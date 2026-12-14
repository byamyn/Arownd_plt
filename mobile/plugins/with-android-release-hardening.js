const { withGradleProperties } = require("@expo/config-plugins");

/**
 * Enable Android release optimizations for distributable builds.
 *
 * R8 shrinks, optimizes, and obfuscates native Java/Kotlin bytecode.
 * Resource shrinking removes resources that are not referenced by the app.
 * These settings apply to release builds only; debug builds remain debuggable.
 */
module.exports = function withAndroidReleaseHardening(config) {
  return withGradleProperties(config, (config) => {
    const properties = config.modResults;
    const enabledProperties = {
      android: {
        enableMinifyInReleaseBuilds: "true",
        enableShrinkResourcesInReleaseBuilds: "true",
      },
    };

    for (const [key, value] of Object.entries(enabledProperties.android)) {
      const existingIndex = properties.findIndex(
        (property) => property.type === "property" && property.key === key
      );

      const entry = { type: "property", key, value };
      if (existingIndex >= 0) {
        properties[existingIndex] = entry;
      } else {
        properties.push(entry);
      }
    }

    config.modResults = properties;
    return config;
  });
};
