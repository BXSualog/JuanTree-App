import sharp from "sharp";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, "../assets");

const sourceDir = "C:/Users/ASUS/.cursor/projects/c-Users-ASUS-Documents-BX-Files-BX-Work-Code-JuanTreePH/assets";

const iconSource = path.join(sourceDir, "aquillarai-icon-source.png");
const splashSource = path.join(sourceDir, "aquillarai-splash-source.png");

const BRAND_GREEN = { r: 27, g: 122, b: 61 };
const SPLASH_BG = { r: 238, g: 248, b: 241 };

async function writeIcon() {
  await sharp(iconSource).resize(1024, 1024, { fit: "cover" }).png().toFile(path.join(assetsDir, "icon.png"));
}

async function writeAndroidAssets() {
  await sharp(iconSource)
    .resize(1024, 1024, { fit: "cover" })
    .png()
    .toFile(path.join(assetsDir, "android-icon-foreground.png"));

  await sharp({
    create: {
      width: 1024,
      height: 1024,
      channels: 3,
      background: BRAND_GREEN,
    },
  })
    .png()
    .toFile(path.join(assetsDir, "android-icon-background.png"));

  await sharp(iconSource)
    .resize(1024, 1024, { fit: "cover" })
    .grayscale()
    .normalize()
    .png()
    .toFile(path.join(assetsDir, "android-icon-monochrome.png"));
}

async function writeSplash() {
  await sharp(splashSource)
    .resize(1284, 2778, {
      fit: "contain",
      background: SPLASH_BG,
    })
    .png()
    .toFile(path.join(assetsDir, "splash.png"));
}

async function writeFavicon() {
  await sharp(iconSource).resize(192, 192, { fit: "cover" }).png().toFile(path.join(assetsDir, "favicon.png"));
}

await mkdir(assetsDir, { recursive: true });
await writeIcon();
await writeAndroidAssets();
await writeSplash();
await writeFavicon();

console.log("Generated brand assets in", assetsDir);
