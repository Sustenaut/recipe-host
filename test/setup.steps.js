// Setting up and upgrading a recipe repository: what a release told a user to
// write (test/fixtures/releases/<tag>), held against this checkout.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Given, When } from '@cucumber/cucumber';
import YAML from 'yaml';
import { checkConfig, loadConfig, loadRepo } from '../lib/repo.js';

const REPO = fileURLToPath(new URL('../', import.meta.url));
const RELEASES = path.join(REPO, 'test/fixtures/releases');

const readYaml = (file) => YAML.parse(fs.readFileSync(file, 'utf8'));

// The steps of the workflows that use recipe-host.
const uses = (workflow) => Object.values(workflow.jobs)
  .flatMap((job) => job.steps)
  .filter((step) => /\/recipe-host@/.test(step.uses ?? ''));

// What these workflows ask of an action that it does not offer.
function workflowProblems(workflows, action) {
  const commands = action.inputs.command.description;
  return workflows.flatMap(uses).flatMap((step) => {
    const unknown = Object.keys(step.with).filter((name) => !(name in action.inputs))
      .map((name) => `the action has no input ${name}`);
    const asked = ['check', 'publish', 'request'].filter((command) => new RegExp(`\\b${command}\\b`).test(step.with.command ?? ''));
    const missing = Object.entries(action.inputs).filter(([name, input]) => input.required && !(name in step.with))
      .map(([name]) => `the action requires the input ${name}`);
    return [...unknown, ...missing, ...asked.filter((command) => !commands.includes(command)).map((command) => `the action has no command ${command}`)];
  });
}

When('I check the README\'s workflows against the release they pin', async function () {
  await this.attempt(() => {
    const readme = fs.readFileSync(path.join(REPO, 'README.md'), 'utf8');
    const workflows = [...readme.matchAll(/^( *)```yaml\n([\s\S]*?)^\1```/gm)]
      .map(([, indent, body]) => YAML.parse(body.replace(new RegExp(`^${indent}`, 'gm'), '')))
      .filter((workflow) => workflow?.jobs);
    const pins = [...new Set(workflows.flatMap(uses).map((step) => step.uses.split('@')[1]))];
    if (pins.length !== 1) throw new Error(`the README's workflows pin ${pins.join(', ') || 'nothing'}`);
    const action = readYaml(path.join(RELEASES, pins[0], 'action.yml'));
    return { pinned: pins[0], problems: workflowProblems(workflows, action) };
  });
});

// The action runs from a copy of the release with its production dependencies
// only, so a library that needs a development one fails here.
Given('recipe-host installed as the action installs it, in {string}', function (dir) {
  const to = path.join(this.pubtest.directory, dir);
  for (const name of ['bin', 'lib', 'app', 'cards', 'package.json', 'package-lock.json']) {
    fs.cpSync(path.join(REPO, name), path.join(to, name), { recursive: true });
  }
  execFileSync('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline', '--prefix', to], { cwd: to, stdio: 'pipe' });
});

When('I upgrade the repository {string} from the release {string}', async function (dir, release) {
  await this.attempt(() => {
    const root = path.join(this.pubtest.directory, dir);
    const workflows = ['recipes.yml', 'requests.yml'].map((name) => readYaml(path.join(RELEASES, release, name)));
    const config = loadConfig(root);
    // A setting recipe-host no longer reads would be dropped without a word.
    const written = readYaml(path.join(root, 'recipe-host.yml'));
    const keys = [...Object.keys(written).map((key) => [key, config[key]]),
      ...Object.keys(written.login ?? {}).map((key) => [`login.${key}`, config.login?.[key]])];
    const unread = keys.filter(([, read]) => read === undefined || read === null)
      .map(([key]) => `recipe-host.yml: ${key} is no longer read`);
    return {
      errors: loadRepo(root).errors,
      settings: [...checkConfig(config), ...unread],
      workflows: workflowProblems(workflows, readYaml(path.join(REPO, 'action.yml'))),
    };
  });
});
