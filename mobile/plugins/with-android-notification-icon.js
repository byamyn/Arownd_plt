const fs = require("node:fs");
const path = require("node:path");
const {
  withAndroidManifest,
  withDangerousMod,
} = require("@expo/config-plugins");

const ICON_NAME = "ic_stat_avocado";
const NOTIFICATION_COLOR = "#D97757";

function withAndroidIconsManifest(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (!application) {
      throw new Error("AndroidManifest.xml is missing the application element");
    }

    application.$["android:icon"] = "@mipmap/ic_launcher";
    application.$["android:roundIcon"] = "@mipmap/ic_launcher_round";

    const metadata = (application["meta-data"] ??= []);
    const entries = [
      {
        name: "com.google.firebase.messaging.default_notification_icon",
        resource: `@drawable/${ICON_NAME}`,
      },
      {
        name: "com.google.firebase.messaging.default_notification_color",
        resource: "@color/notification_color",
      },
    ];

    for (const entry of entries) {
      const existing = metadata.find(
        (item) => item.$["android:name"] === entry.name
      );
      if (existing) {
        existing.$["android:resource"] = entry.resource;
      } else {
        metadata.push({
          $: {
            "android:name": entry.name,
            "android:resource": entry.resource,
          },
        });
      }
    }

    return config;
  });
}

function copyDirectoryContents(source, target) {
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) {
      copyDirectoryContents(from, to);
    } else {
      // Android treats PNG and WebP files with the same resource basename as
      // duplicate resources. Expo's adaptive-icon plugin may generate WebP
      // launchers; our source set intentionally supplies PNG assets. Remove
      // only the conflicting alternate encoding before copying the canonical
      // asset, while leaving unrelated resources untouched.
      const extension = path.extname(entry.name).toLowerCase();
      if (extension === ".png" || extension === ".webp") {
        const alternateExtension = extension === ".png" ? ".webp" : ".png";
        const alternate = path.join(
          target,
          `${path.basename(entry.name, extension)}${alternateExtension}`
        );
        if (fs.existsSync(alternate)) {
          fs.rmSync(alternate, { force: true });
        }
      }
      fs.copyFileSync(from, to);
    }
  }
}

function withAndroidIconResources(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const sourceRes = path.join(
        projectRoot,
        "assets",
        "android",
        "avocado",
        "res"
      );
      const targetRes = path.join(
        projectRoot,
        "android",
        "app",
        "src",
        "main",
        "res"
      );

      if (!fs.existsSync(sourceRes)) {
        throw new Error(
          "Android icon resources are missing. Run the icon asset sync workflow first."
        );
      }

      // Preserve all supplied launcher densities and adaptive-icon XML.
      for (const directory of [
        "mipmap-hdpi",
        "mipmap-mdpi",
        "mipmap-xhdpi",
        "mipmap-xxhdpi",
        "mipmap-xxxhdpi",
        "mipmap-anydpi-v26",
      ]) {
        const source = path.join(sourceRes, directory);
        if (!fs.existsSync(source)) {
          throw new Error(`Required Android launcher resource folder missing: ${directory}`);
        }
        copyDirectoryContents(source, path.join(targetRes, directory));
      }

      // Merge the white adaptive background while retaining notification color.
      const valuesDir = path.join(targetRes, "values");
      fs.mkdirSync(valuesDir, { recursive: true });
      fs.writeFileSync(
        path.join(valuesDir, "ic_launcher_background.xml"),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FFFFFF</color>\n</resources>\n`
      );
      fs.writeFileSync(
        path.join(valuesDir, "notification_color.xml"),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="notification_color">${NOTIFICATION_COLOR}</color>\n</resources>\n`
      );

      // Copy all density-specific monochrome notification status-bar assets.
      const drawableDirs = fs
        .readdirSync(sourceRes, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isDirectory() && entry.name.startsWith("drawable-")
        );

      let copiedNotificationIcons = 0;
      for (const directory of drawableDirs) {
        const sourceIcon = path.join(
          sourceRes,
          directory.name,
          `${ICON_NAME}.png`
        );
        if (!fs.existsSync(sourceIcon)) continue;

        const targetDir = path.join(targetRes, directory.name);
        fs.mkdirSync(targetDir, { recursive: true });
        fs.copyFileSync(
          sourceIcon,
          path.join(targetDir, `${ICON_NAME}.png`)
        );
        copiedNotificationIcons += 1;
      }

      if (copiedNotificationIcons === 0) {
        throw new Error("No density-specific ic_stat_avocado.png resources were found");
      }

      return config;
    },
  ]);
}

module.exports = function withAndroidIcons(config) {
  config = withAndroidIconsManifest(config);
  return withAndroidIconResources(config);
};
