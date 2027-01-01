# Apple Music 收听状态

首页展示你主动公开的歌名、歌手、进度、时长和播放或暂停状态。访客不能控制设备。采集端不传音频、账号或通知内容。请注意，访问公开接口的人也能自行保存记录。

## 部署

在 Netlify 的 Functions 环境变量配置以下内容，然后重新部署。不要把密钥放进 Git 或任何 VITE_ 变量。

- MUSIC_PUSH_TOKEN 使用独立的随机密钥，至少 32 个字符。可在本机运行 `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` 生成。只有自己的采集端需要这个值。
- UPSTASH_REDIS_REST_URL 和 UPSTASH_REDIS_REST_TOKEN 使用同一个 Upstash Redis 数据库的 REST 地址和读写令牌。只交给服务端。线上函数通过它共享当前状态，只保留网页播放器最新的一条数据，75 秒过期。
- APPLE_MUSIC_PLAYLIST_URL 可填 Apple Music 公开歌单分享地址，独立于播放状态。歌单来自公开页面的结构化数据，页面结构变化可能影响解析。

未设置 MUSIC_PUSH_TOKEN 时不接收上报。开发环境只需在启动 pnpm dev 的终端设置 MUSIC_PUSH_TOKEN，不设 Redis 时使用进程内存。请勿让本地测试环境使用生产库。

## Apple Music Web Player

用 Tampermonkey 新建用户脚本，粘贴 apple-music.user.js 全文并保存。打开或刷新 music.apple.com，在扩展的脚本菜单选择「设置上报密钥」，输入 MUSIC_PUSH_TOKEN。留空可关闭。只在一个标签页播放。脚本读取网页媒体元素，试听只报告试听长度。后台标签页休眠会导致状态过期。

## 检查

访问 /api/playback。未启用或没有有效状态时返回 null，存储不可用时返回 HTTP 503。网页脚本约每 20 秒发送心跳，状态变化会提前发送。面板可见时约每 12 秒刷新，播放进度在两次刷新之间按本机时间推进。没有可靠进度时不显示时间条。
