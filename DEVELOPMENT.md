# 开发说明 · v2027.1.1-pre.2

浏览器运行的烟花版同时支持静态站点和本地双文件。保持现有页面可访问时，修改 src 里的文件，再构建并检查输出。

## 目录

| 文件或目录 | 用途 |
| --- | --- |
| src/index.html、src/index.css、src/album.js | 欢迎页、校园相册和直达入口 |
| src/walk.html、src/walk.css | 漫游界面、操作说明、设置 |
| src/fireworks.mjs | 两个页面共用的烟花粒子、重力、拖尾和新年祝福 |
| src/app.mjs | 视角、触屏摇杆、步行、飞行、跳跃、传送与启动流程 |
| src/renderer.mjs、src/shaders.mjs、src/post.mjs | 渲染、光照、阴影和后处理 |
| src/ground、src/map、src/occlusion | 地表碰撞、小地图和遮挡判断 |
| src/locations.json、src/thumbs.json | 地点配置和预览图。坐标前两项为水平位置，第三项为高度 |
| src/load.mjs、src/load-offline.mjs | 网络分块加载及离线内嵌数据加载 |
| campus、album | 模型、可行走地表、纹理、地图及九张模型渲染图 |
| build.mjs、package-lock.json | 打包逻辑和依赖版本锁定 |
| tests | 路线、视角切换、触屏和烟花逻辑测试 |

## 本地开发

```sh
npm ci
npm run build
python -m http.server 8000 --bind 127.0.0.1 --directory dist/web
```

访问 http://127.0.0.1:8000/ 。静态服务器可用任意本地工具替代。离线版直接打开 dist/offline/index.html，保留同目录的 walk.html。

构建只读取 src、campus、album 和已安装依赖。根目录已有的 index.html、walk.html、player.js 和 campus/thumbs.json 是 GitHub Pages 运行文件，修改它们不会影响重新构建。发布时同步 dist/web 下的网页产物，含按需加载的 campus/thumbs.json 与 umami.js，不要把 node_modules、私人素材或本地凭证提交到仓库。

## 修改和验证

1. 修改校门视角时，在 src/locations.json 找到 gate2。eye 为相机位置，to 为目标点。添加地点时使用唯一 id，并检查地图标记和缩略图。
2. 修改烟花时编辑 src/fireworks.mjs。构建时把同一份代码注入首页和漫游入口。
3. 运行 npm test。它会先构建，再检查 29 个步行机位、32 条路线在五种帧率和两档速度下的表现，以及触屏方向、灵敏度、烟花结束时的清理、校门附近刷新恢复及缩略图加载。
4. 测试使用模拟输入。发布前仍建议在手机上检查摇杆、横竖屏切换和画质，电脑上验证飞行落地，以及离线打开相册与校园。

本项目使用已导出的校园数据。修改程序无需重新烘焙场景。重新建模或重做地表碰撞需要独立的建模与导出工程。

## 网页统计脚本

网页版使用 src/vendor/umami.js（由 Umami Cloud 官方脚本复制），构建时复制到 dist/web/umami.js，部署时同步到仓库根目录。通过 SHA-256 指纹控制缓存及完整性，仍向官网 gateway.umami.is 上报；保留 DNT/GPC 检查，离线版不含统计。更新脚本时仅从官方 https://cloud.umami.is/script.js 取文件，复核并运行 npm test 后同步发布。

## 公开版校园资源缓存

先更新 src/web-release.txt 的网页修订号和北京时间，再构建。在线版把每个校园文件的内容摘要和长度写入 player.js，漫游入口和脚本使用内容版本参数。不要提前请求不带资源版本的二进制文件。页面、脚本、访问统计继续使用原有网络加载流程。加载器直接访问 Cache Storage，不接管导航，也不需要安装应用。无法打开 Cache Storage 时尝试 IndexedDB，两者均不可用时走普通网络请求。

启动时读取 50 个文件，地图和传送缩略图各在首次使用时读取。按原始路径覆盖写入同名文件，校验压缩内容后再解压。设置中统计的本地命中数仅包括应用缓存。普通浏览器缓存也有可能免去网络传输。部署首页、漫游页和程序时一起同步变更的资源文件，保持公开网址不变。离线版继续使用内嵌资源。
