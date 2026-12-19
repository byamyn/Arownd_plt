const fs = require("node:fs");
const path = require("node:path");
const {
  withAndroidManifest,
  withDangerousMod,
} = require("@expo/config-plugins");

const ICON_NAME = "ic_stat_avocado";
const NOTIFICATION_COLOR = "#D97757";

function withFirebaseNotificationIcon(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (!application) {
      throw new Error("AndroidManifest.xml is missing the application element");
    }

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

function withNotificationResources(config) {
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
          "Android notification icon resources are missing. Run the icon asset sync workflow first."
        );
      }

      fs.mkdirSync(targetRes, { recursive: true });
      const drawableDirs = fs
        .readdirSync(sourceRes, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isDirectory() && entry.name.startsWith("drawable-")
        );

      let copied = 0;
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
        copied += 1;
      }

      if (copied === 0) {
        throw new Error("No ic_stat_avocado.png density resources were found");
      }

      const valuesDir = path.join(targetRes, "values");
      fs.mkdirSync(valuesDir, { recursive: true });
      fs.writeFileSync(
        path.join(valuesDir, "notification_color.xml"),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="notification_color">${NOTIFICATION_COLOR}</color>\n</resources>\n`
      );

      return config;
    },
  ]);
}

module.exports = function withAndroidNotificationIcon(config) {
  config = withFirebaseNotificationIcon(config);
  return withNotificationResources(config);
};
