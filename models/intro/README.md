# Intro avatar

The baked skinned mesh uses the MakeHuman base mesh, young adult male morphs,
default rig, and weights from https://github.com/makehumancommunity/makehuman.
The short hair, casual outfit, shoes, eye texture and skin are from the
MakeHuman Community CC0 system asset pack. The scruffy beard is by WDG from
the MakeHuman Community CC0 bodyparts05 asset pack.

Sources: https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html
and https://static.makehumancommunity.org/assets/assetpacks/bodyparts05.html.

The source meshes and textures are CC0. The site ships only the fitted, clothed
mesh and optimized textures. To regenerate the mesh from extracted source
assets, run:

```sh
node asset-tools/build-intro-avatar.mjs path/to/makehuman-source models/intro/devraj.bin
```
