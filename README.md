# 重返香中 · 2027 新年烟花版

**04 · 网页 v2027.1.1-pre.2 · PRE 预览版 · 仍在开发，尚未完成**

给在东莞寮步香市中学上过学的朋友们，送一份可以走进去的新年礼物。从校门出发，沿着熟悉的校道走到体育馆，或直接去四楼找找以前的座位。这个项目由校友个人制作，与学校官方无关。

## 两种游览方式

在线版已更新至 PRE.2，下载时请核对压缩包文件名中的版本号。

| 设备 | 入口 | 怎么打开 |
| --- | --- | --- |
| Windows 64 位电脑 | **[下载 Unity 原生游戏 ZIP，约 224 MB](https://github.com/MaxJayL/xiangzhong/releases/download/v2027.1.1-pre.1-win64/Xiangzhong-2027-Win64-v2027.1.1-pre.1.zip)** | 完整解压，双击 **ReturnToXiangzhong.exe**。在本机实时渲染，无需浏览器和 Unity 编辑器。 |
| 手机或电脑浏览器 | **[直接在线游览](https://maxjayl.github.io/xiangzhong/)** · [下载离线 HTML 版，约 26 MB](https://github.com/MaxJayL/xiangzhong/releases/download/v2027.1.1-pre.1-win64/Xiangzhong-2027-HTML-v2027.1.1-pre.1.zip) | 在线直接进入。离线请完整解压后用浏览器打开 **index.html**。 |

[查看发布说明和校验文件](https://github.com/MaxJayL/xiangzhong/releases/tag/v2027.1.1-pre.1-win64) · [下载完整网页源码 ZIP](https://github.com/MaxJayL/xiangzhong/archive/refs/heads/main.zip)

Windows 版请保留游戏目录内的 DLL 和 Data 文件夹，建议预留 1 GB 空间。可断网游览。联网时使用 Unity 匿名登录、最近地点及存档时间同步、诊断和游戏事件统计。截图保存在本机。

![从正门望向香市中学的校道，三维模型渲染图](album/02.jpg)

## 帮我把香中还原得更准确

欢迎大家提意见、指出记忆里的不同，也欢迎提供有权分享的校园照片。部分台阶、建筑比例、室内布置和植物还在校对，手机上的操作和性能也在继续调整。

- **[提意见或报告问题](https://github.com/MaxJayL/xiangzhong/issues/new?template=feedback.md)**　告诉我从哪里出发、朝哪边走、到了哪里遇到问题。手机卡顿或转向不习惯，也可以写上机型和浏览器。
- **[提供校园照片或认领地点](https://github.com/MaxJayL/xiangzhong/issues/new?template=photos.md)**　最想补齐体育馆前左转去男宿的路、舞台对面的侧门、食堂门口的台阶，以及初三教学楼的楼梯转角。写上大概年份、站在哪里、镜头朝向哪边就很有帮助。只用文字描述也欢迎。

**GitHub Issues 是公开的。** 请只提交本人拍摄或已获授权公开的素材，先遮挡人脸、姓名、校牌和车牌，去除定位信息。请勿上传学生个人资料或宿舍内部照片。照片是否可用于建模、是否允许展示原图和如何署名，请在投稿时分别说明。

## 打开与操作

手机建议直接用在线版。首次加载三维校园约 23 MB，网络较慢时可以先看相册。电脑也可下载离线 HTML 版，**解压整个 ZIP，再双击 index.html**，无需安装 Unity 或登录账号。网页版三维画面需浏览器支持 WebGL 2。

| 操作 | 手机 | 电脑 |
| --- | --- | --- |
| 移动、跳跃 | 左侧摇杆和跳跃键 | WASD 移动，Shift 加速，空格跳跃 |
| 转头 | 右滑向右看，上滑抬头 | 单击画面后移动鼠标，Esc 释放 |
| 换地点 | 底部传送或地图 | G 传送，M 地图 |
| 切换视角 | 鸟瞰、步行或飞行 | 1、2、3 切换，飞行时 E 上升，Q 下降 |

## 版本记录

**v2027.1.1-pre.2（2027 年 1 月 1 日）**　鸟瞰模式支持鼠标和触屏灵敏度，默认向右拖就向右看。按 1 查看全校，旋转、缩放或平移后按 2 回原处步行，双击地面另选落点。正面遇到小障碍时，若侧边有平坦的通路，角色会尝试贴边绕行。宿舍、操场的道路和沿线建筑仍待照片校对。

**v2027.1.1-pre.1（2027 年 1 月 1 日）**　首页和校门加入新年烟花。默认夕阳和「精致」画质，设置中可切换「自动」或「流畅」，也可以调节触屏转头灵敏度。更新了体育馆和食堂通道、男宿路线、乒乓球雨廊和初三台阶。启用系统减少动态效果时不播放烟花。

[下载首版网页静态文件 ZIP](https://github.com/MaxJayL/xiangzhong/archive/refs/heads/web-v2027.1.1-pre.1.zip) · [查看开发说明](DEVELOPMENT.md) · [浏览源码](src/)

## 参与开发

使用 Node.js 22 或更新版本，在项目根目录运行以下命令。

```sh
npm ci
npm test
```

测试会先构建两个版本。单独构建可执行 `npm run build`。输出目录为 `dist/web` 和 `dist/offline`。

这是烟花版的 Three.js 程序工程，包含未压缩客户端源码、页面模板、图像、校园运行资源、构建脚本与测试。Windows 版本以独立的 Unity 程序发布，下载时请选 Win64 压缩包。原始 Unity 和 Blender 工程、私人照片及账号配置未包含在此次发布中。

原创程序代码采用 [MIT 许可](LICENSE)。校园模型、校景图和学校标识不在代码许可范围内。另见[第三方许可](THIRD_PARTY.md)。
