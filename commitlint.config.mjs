export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "header-max-length": [2, "always", 100],
    "body-max-line-length": [1, "always", 120],
    // Sentence-case subjects are allowed ("docs: Gmail API email setup state").
    // Still reject Start Case, PascalCase and ALL CAPS.
    "subject-case": [2, "never", ["start-case", "pascal-case", "upper-case"]],
  },
};
