@recipe-host
Feature: Setting up a recipe repository, and moving it to a newer recipe-host

  People run their own recipe sites from their own repositories, pinning a
  release of recipe-host in two workflows. test/fixtures/releases/<tag> holds
  what a release told them to write: the two workflows of its README, the
  recipe-host.yml of its FORMAT.md and its action.yml. recipes-v0.1.0 holds
  recipes and ingredients as the first release had them. A release that
  changes what a user writes adds its folder here.

  Scenario: The README's workflows pass only inputs that the release they pin has
    When I check the README's workflows against the release they pin
    Then the result's "pinned" is "v0.3.0"
    And the result's "problems" is "[]"

  Scenario: A new repository set up from the README with the released files checks and builds
    Given a scratch directory
    And recipe-host installed as the action installs it, in "action"
    And a file "mine/recipes" copied from "test/fixtures/releases/recipes-v0.1.0/recipes"
    And a file "mine/ingredients" copied from "test/fixtures/releases/recipes-v0.1.0/ingredients"
    And a file "mine/recipe-host.yml" copied from "test/fixtures/releases/v0.3.0/recipe-host.yml"
    When I run "node action/bin/recipe-host.js build --root mine --out site --no-cards"
    Then it succeeds
    And the file "site/index.html" exists
    And the file "site/index.json" includes "salsa-verde"

  Scenario Outline: A repository written for an older release still works after upgrading
    Given a scratch directory
    And a file "mine/recipes" copied from "test/fixtures/releases/recipes-v0.1.0/recipes"
    And a file "mine/ingredients" copied from "test/fixtures/releases/recipes-v0.1.0/ingredients"
    And a file "mine/recipe-host.yml" copied from "test/fixtures/releases/<release>/recipe-host.yml"
    When I upgrade the repository "mine" from the release "<release>"
    Then the result's "errors" is "[]"
    And the result's "settings" is "[]"
    And the result's "workflows" is "[]"

    Examples:
      | release |
      | v0.1.0  |
      | v0.1.4  |
      | v0.2.1  |
      | v0.3.0  |
