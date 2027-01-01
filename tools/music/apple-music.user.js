// ==UserScript==
// @name         1plus Apple Music status
// @namespace    https://1plus.me/
// @version      1.0
// @match        https://music.apple.com/*
// @noframes
// @grant        GM_registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      1plus.me
// ==/UserScript==

/* global GM_registerMenuCommand, GM_getValue, GM_setValue, GM_xmlhttpRequest */
(() => {
  let previous = ''
  let sent = 0
  let busy = false
  GM_registerMenuCommand('设置上报密钥（留空关闭）', () => {
    // eslint-disable-next-line no-alert -- explicit userscript settings action
    const key = window.prompt('仅上传 Apple Music 歌名、歌手、播放状态与时间到 1plus.me')
    if (key != null)
      GM_setValue('token', key.trim())
  })

  setInterval(() => {
    const key = GM_getValue('token', '')
    if (busy || key.length < 32)
      return
    const players = [
      ...document.querySelectorAll('audio, video'),
    ].filter(el => !el.ended && el.readyState >= 1)
    const player = players.find(el => !el.paused) ?? players.find(el => el.currentTime > 0)
    // eslint-disable-next-line unicorn/prefer-dom-node-text-content -- keep line breaks between song and artist
    const text = document.querySelector('.player-lcd__metadata')?.innerText.split('\n')
    const meta = navigator.mediaSession?.metadata
    const title = meta?.title || text?.[0]
    const artist = meta?.artist || text?.[1]
    if (!player && !previous)
      return
    if (player && !title)
      return
    const state = !player
      ? 'stopped'
      : player.paused ? 'paused' : 'playing'
    if (state === 'paused' && !previous)
      return
    const id = player
      ? JSON.stringify([state, title, artist])
      : ''
    if (id === previous && Date.now() - sent < 20000)
      return
    busy = true
    GM_xmlhttpRequest({
      url: 'https://1plus.me/api/playback',
      method: 'POST',
      anonymous: true,
      headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      data: JSON.stringify({
        source: 'web',
        state,
        title,
        artist,
        position: player?.currentTime * 1000,
        duration: player?.duration * 1000,
      }),
      timeout: 6000,
      onload(response) {
        busy = false
        if (response.status === 204) {
          previous = id
          sent = Date.now()
        }
      },
      ontimeout() { busy = false },
      onerror() { busy = false },
      onabort() { busy = false },
    })
  }, 2000)
})()
