# Scenery models

All three models are derivatives of Poly Haven assets released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). See [Poly Haven's license](https://polyhaven.com/license). These files carry the models and their textures locally. The scene has no external asset requests.

| File | Source and artists | Browser version |
| --- | --- | --- |
| `rocks.glb` | [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02), Kless Gyzen | Pieces 08, 09 and 12, centred at their own feet. 859 triangles total. Desaturated 512 px base color, 384 px normal. Snow is shaded in the scene. |
| `crate.glb` | [Wooden Crate 02](https://polyhaven.com/a/wooden_crate_02), James Ray Cock and Jurita Burger | Lid and body joined, 728 triangles. Occlusion baked into the 384 px color map. |
| `lantern.glb` | [Wooden Lantern 01](https://polyhaven.com/a/wooden_lantern_01), James Ray Cock | Body, door and handle joined, 1,353 triangles including the panes. Occlusion baked into the 384 px color map. Emissive glass replaces the original glass material. |

The source glTF meshes were simplified in Blender. UVs and normals were retained, transforms applied and the resized maps encoded as WebP inside binary glTF. Repeated scenery uses shared instanced geometry. Reduced detail skips the models.
