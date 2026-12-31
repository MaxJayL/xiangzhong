# 重返香中 · 2027 新年烟花版

**v2027.1.1-pre.1** · 2027 年 1 月 1 日 · 校友个人制作，非校方发布

[下载离线纪念版 ZIP](https://github.com/MaxJayL/xiangzhong/archive/refs/heads/offline-v2027.1.1-pre.1.zip) · [在线漫游](https://maxjayl.github.io/xiangzhong/v2027.1.1-pre.1/) · [查看网页版文件](https://github.com/MaxJayL/xiangzhong/tree/main/v2027.1.1-pre.1)

## 打开校园

解压整个 ZIP，在文件夹里双击 **index.html**。点「从校门出发」进入三维校园，或选择相册。两个 HTML 放在同一目录即可离线使用。只想进校园也可以直接打开 walk.html。无需安装 Unity、Node.js 或登录账号。

电脑推荐新版 Edge 或 Chrome 并启用硬件加速。手机建议走在线入口，微信文件预览可能禁用脚本。三维画面需要 WebGL 2。

## 这一版有什么

- 首页和校门上空有一轮新年烟花。启用系统的减少动态效果选项时不播放。
- 默认夕阳和「精致」画质。卡顿时到右上角设置切换「自动」或「流畅」。
- 手机左手摇杆移动，右滑向右看，上滑抬头。设置中可以调灵敏度或切换旧版反向拖动。
- 电脑用 WASD 移动、Shift 加速、空格跳跃。单击画面后移动鼠标转头，Esc 释放鼠标。1 鸟瞰、2 步行、3 飞行，飞行时 E 上升、Q 下降。
- 按 G 传送或 M 打开地图。试试从校门走到体育馆，左转去男宿，或从舞台对面的侧门去食堂。

校景根据公开资料和记忆复原。台阶、室内比例、植被等仍在校对。欢迎通过 Issues 留下地点、版本和修正建议，请勿提交含人脸、校牌姓名或未成年人个人信息的照片。

## 修改和构建

本分支发布 Three.js 网页客户端和编译后的校园资源。原始 Unity 工程、建模源文件和私人影像未包含在本次发布中。

1. 使用 Node.js 22 或更新版本，在本目录执行 npm install 和 npm run build。
2. dist/offline 里放着新生成的双文件离线版。dist/web 是静态站点，可用 python -m http.server 8000 --directory dist/web 本地预览。
3. src/app.mjs 负责烟花和操作，src/renderer.mjs 负责画质和光照。地图、行走和遮挡计算分别在 src/map、src/ground 和 src/occlusion。
4. 两个根目录 HTML 同时保存界面模板和内嵌资源。构建脚本读取它们，恢复地图、校景和纹理，并用源码重新编译漫游程序。修改页面或相册时请保留内嵌资源标签。首页烟花在 index.html 中单独运行。

## 许可

本分支的原创程序代码采用 MIT 许可，详见 LICENSE。校园模型、校景图和学校标识不在代码许可范围内。第三方库和纹理许可见 THIRD_PARTY.md。
