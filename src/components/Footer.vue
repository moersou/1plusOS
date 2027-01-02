<script setup lang="ts">
import { later } from '~/logics/later'
import { iconFor } from '~/logics/machine'
import { showFiles } from '~/logics/show'
import { SITE_YEAR } from '~/logics/site-year'

// the anomaly tally, and the list it counts against, stay out of the first script
const FindsCount = later(() => import('./FindsCount.vue'))
// the clock to tonight's compression, the same: until it comes its place keeps its width
const WipeClock = later(() => import('./WipeClock.vue'))
</script>

<template>
  <footer class="sect foot copyright">
    <div class="l">
      <p class="motto">
        Every record here is kept. That is how it remembers.
      </p>
      <div class="legal">
        <p><a class="a" href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank">CC BY-NC-SA 4.0</a> · {{ SITE_YEAR }}–present © <span class="by">Neil</span></p>
        <span class="fc"><FindsCount /></span>
      </div>
      <!-- it was wiped every night, so it printed itself out: /daily keeps one printout a day. The clock is last on its
           line, and its place is held from the first paint (.wc), so its coming and its width move nothing -->
      <p class="wipe">
        <RouterLink class="a" to="/daily">
          Printouts
        </RouterLink> · Memory compression in <span class="wc"><WipeClock /></span>
      </p>
      <p class="credit map-credit">
        Map of Chongqing <a class="a" href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors (ODbL)</a>
      </p>
      <p v-if="showFiles" class="credit">
        Person of Interest © Warner Bros. Television, Kilter Films, Bad Robot. Sounds used as homage.
        <a class="a" href="https://github.com/moersou/1plusOS/blob/main/public/assets/show/SOURCES.md" target="_blank">Sources</a>
      </p>
    </div>
    <nav aria-label="More">
      <RouterLink class="a" to="/media">
        <img class="ico" :src="iconFor('/media')" alt="" width="16" height="16">Media
      </RouterLink>
      <a class="a" href="/feed.xml" target="_blank"><img class="ico" :src="iconFor('rss')" alt="" width="16" height="16">RSS</a>
      <a class="a" href="https://t.me/neilzee" target="_blank" rel="noopener"><span class="ico i-ri-telegram-2-fill" aria-hidden="true" />Telegram</a>
      <a class="a" href="https://wa.me/447566770755?text=hey%20there" target="_blank" rel="noopener"><span class="ico i-ri-whatsapp-fill" aria-hidden="true" />WhatsApp</a>
    </nav>
  </footer>
</template>

<style>
.foot .l {
  min-width: 0;
}
/* Borrow space from the top padding without shifting the links below. */
.foot .motto {
  position: relative;
  top: -12px;
}
/* as wide and tall as the tally's button: "· Anomalies 00/00" in its type, a thumb tall where touch is */
.foot .fc {
  display: inline-block;
  min-width: calc(17 * (1ch + 0.06em));
  min-height: 20px;
  vertical-align: top;
  font: 400 11px/20px var(--font-mono);
}
@media (pointer: coarse) {
  .foot .fc {
    min-height: var(--ctl-touch);
    vertical-align: middle;
  }
}
.foot .legal {
  margin-top: 8px;
}
.foot .legal p {
  display: inline;
}
.foot .legal + .wipe {
  margin-top: 8px;
}
.foot .wipe {
  font: var(--type-label);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.foot .wc {
  display: inline-block;
  min-width: calc(5 * (1ch + 0.06em));
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
}
.foot .credit {
  font: var(--type-label);
}
@media (min-width: 481px) {
  .foot .l,
  .foot nav {
    font: 400 13px/20px var(--font-body);
  }
  .foot .l p,
  .foot .fc .anom {
    font: inherit;
  }
  .foot .legal,
  .foot .legal + .wipe,
  .foot .l .credit {
    margin-top: 4px;
  }
  .foot .fc,
  .foot .wc {
    font-family: var(--font-mono);
  }
  .foot .fc {
    font-size: inherit;
    vertical-align: baseline;
    margin-inline-start: 0.35em;
  }
  /* Keep the same text baseline while the tally button loads. */
  .foot .fc::before {
    content: '\200B';
  }
}
@media (max-width: 480px) {
  .foot .motto {
    top: -8px;
  }
  .foot .l {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font: 400 12px/18px var(--font-body);
  }
  .foot .l :is(p, .fc, .anom) {
    font: inherit;
  }
  .foot .l .fc {
    order: 1;
    align-self: flex-start;
    min-height: 18px;
    margin-top: 4px;
    display: flex;
  }
  .foot .legal {
    display: contents;
  }
  .foot .legal p {
    order: 3;
    margin-top: 4px;
  }
  .foot .legal + .wipe {
    order: 2;
    margin-top: 0;
    letter-spacing: 0.03em;
  }
  .foot .credit {
    order: 4;
    margin-top: 0;
  }
  .foot .map-credit {
    order: 5;
  }
}
@media (max-width: 480px) and (pointer: coarse) {
  .foot .l .fc,
  .foot .wipe .a {
    min-height: var(--ctl-touch);
  }
  .foot .wipe .a {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
  }
}
.no-copyright ~ .copyright,
main > :has(.no-copyright) ~ .copyright {
  display: none;
}
</style>
