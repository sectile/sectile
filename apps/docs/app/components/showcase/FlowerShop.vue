<script setup lang="ts">
import { defineTheme, useOverlay, type DateValue } from '@sectile/opus'
import { Heart, ShoppingBag, Truck, X } from '@lucide/vue'
import { computed, ref } from 'vue'

interface CartLine {
  id: string
  name: string
  detail: string
  image: string
  price: number
  count: string
}

const theme = defineTheme({ density: 'spacious' })
const currency = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' })
const freeDelivery = 50_000
const deliveryFee = 4_000

const location = [
  { label: '모루 꽃집', href: '#flower-shop' },
  { label: '꽃다발', href: '#flower-shop' },
  { label: '분홍 작약 꽃다발' },
]
const pictures = [
  { id: 'bouquet', title: '활짝 핀 분홍 작약', src: '/lightbox/pink-flower.jpg' },
  { id: 'garden', title: '농장에 핀 보라색 꽃', src: '/lightbox/purple-flowers.jpg' },
  { id: 'bees', title: '꽃에 앉은 벌', src: '/lightbox/bees.jpg' },
]
const sizes = [
  { value: 'small', label: '다섯 송이', description: '18,000원, 책상 위에 두기 좋습니다.', price: 18_000 },
  { value: 'medium', label: '열 송이', description: '32,000원, 식탁에 어울립니다.', price: 32_000 },
  { value: 'large', label: '열다섯 송이', description: '45,000원, 선물로 가장 많이 고릅니다.', price: 45_000 },
]
const wraps = [
  { value: 'paper', label: '종이', price: 0 },
  { value: 'cloth', label: '천', price: 5_000 },
  { value: 'vase', label: '꽃병', price: 12_000 },
]
const scores = ['1', '2', '3', '4', '5'].map(value => ({ value, label: `${value}점` }))
const details = [
  { value: 'care', label: '꽃 관리법', text: '줄기 끝을 비스듬히 자르고 하루에 한 번 물을 갈아 주세요. 직사광선을 피하면 열흘쯤 볼 수 있습니다.' },
  { value: 'delivery', label: '배송 안내', text: '고른 날 오전 11시부터 오후 6시 사이에 도착합니다. 50,000원 이상이면 배송비가 없습니다.' },
  { value: 'refund', label: '교환과 환불', text: '받은 날 사진을 보내 주시면 새 꽃으로 바꿔 드리거나 환불해 드립니다.' },
]
const others = [
  { id: 'violet', name: '보라 들꽃 묶음', price: 15_000, image: '/lightbox/purple-flowers.jpg', alt: '보라색 들꽃', fresh: true },
  { id: 'honey', name: '벌꿀 한 병', price: 21_000, image: '/lightbox/bees.jpg', alt: '꽃에 앉은 벌', fresh: false },
  { id: 'poster', name: '꽃 그림 포스터', price: 12_000, image: '/lightbox/flower-poster.jpg', alt: '꽃을 그린 포스터', fresh: false },
]

const picture = ref<string | null>('bouquet')
const size = ref<string | null>('medium')
const wrap = ref<string | null>('paper')
const count = ref('1')
const today = new Date()
const day = (offset: number): DateValue => {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }
}
const firstDay = day(1)
const lastDay = day(30)
const arrival = ref<DateValue | null>(day(2))
const liked = ref(false)
const opened = ref<string | null>('care')

const cart = ref<CartLine[]>([])
const cartPanel = useOverlay()
const openCart = cartPanel.bind(() => undefined)
const ordered = ref(false)

const chosenSize = computed(() => sizes.find(item => item.value === size.value))
const chosenWrap = computed(() => wraps.find(item => item.value === wrap.value))
const total = computed(() => ((chosenSize.value?.price ?? 0) + (chosenWrap.value?.price ?? 0)) * Number(count.value || 0))
const sellable = computed(() => chosenSize.value !== undefined && chosenWrap.value !== undefined && arrival.value !== null && Number(count.value) > 0)
const cartCount = computed(() => cart.value.reduce((sum, line) => sum + Number(line.count || 0), 0))
const goods = computed(() => cart.value.reduce((sum, line) => sum + line.price * Number(line.count || 0), 0))
const delivery = computed(() => goods.value === 0 || goods.value >= freeDelivery ? 0 : deliveryFee)

function put(line: Omit<CartLine, 'count'>, amount: number) {
  const known = cart.value.find(item => item.id === line.id)
  if (known) known.count = String(Math.min(9, Number(known.count) + amount))
  else cart.value.push({ ...line, count: String(amount) })
  ordered.value = false
  void cartPanel.requestOpen(undefined)
}

function addBouquet() {
  if (!sellable.value || !chosenSize.value || !chosenWrap.value || !arrival.value) return
  const { month, day: date } = arrival.value
  put({
    id: `peony-${chosenSize.value.value}-${chosenWrap.value.value}-${month}-${date}`,
    name: '분홍 작약 꽃다발',
    detail: `${chosenSize.value.label}, ${chosenWrap.value.label} 포장, ${month}월 ${date}일 도착`,
    image: '/lightbox/pink-flower.jpg',
    price: chosenSize.value.price + chosenWrap.value.price,
  }, Number(count.value))
}

function order() {
  cart.value = []
  ordered.value = true
}
</script>

<template>
  <UIThemeProvider id="flower-shop" class="flower-shop" :theme="theme">
    <header class="shop-header">
      <strong class="shop-brand">모루 꽃집</strong>
      <UIButton :icon="ShoppingBag" variant="ghost" aria-haspopup="dialog" :action="openCart">
        장바구니<UIBadge v-if="cartCount" tone="accent">{{ cartCount }}</UIBadge>
      </UIButton>
      <UIDrawer :controller="cartPanel" side="right" title="장바구니">
        <template #body>
          <div v-if="cart.length" class="cart">
            <ul class="cart__lines" aria-label="담은 상품">
              <li v-for="line in cart" :key="line.id">
                <UIImage class="cart__picture" :src="line.image" alt="" />
                <div class="cart__texts">
                  <strong>{{ line.name }}</strong>
                  <small>{{ line.detail }}</small>
                  <span>{{ currency.format(line.price) }}</span>
                </div>
                <UIIconButton :icon="X" variant="ghost" size="sm" :label="`${line.name} 빼기`" @click="cart = cart.filter(item => item !== line)" />
                <UISpinButton v-model="line.count" class="cart__count" size="sm" min="1" max="9" :aria-label="`${line.name} 수량`" />
              </li>
            </ul>
            <UIProgress :value="Math.min(goods, freeDelivery)" :max="freeDelivery" label="배송비가 없어지는 금액">
              <template #value>{{ goods >= freeDelivery ? '배송비가 없습니다.' : `${currency.format(freeDelivery - goods)}을 더 담으면 배송비가 없습니다.` }}</template>
            </UIProgress>
          </div>
          <p v-else class="cart__empty" role="status">{{ ordered ? '주문을 받았습니다. 도착하는 날 아침에 문자로 알려 드리겠습니다.' : '담은 상품이 없습니다.' }}</p>
        </template>
        <template v-if="cart.length" #actions>
          <dl class="cart__sum">
            <div><dt>상품</dt><dd>{{ currency.format(goods) }}</dd></div>
            <div><dt>배송비</dt><dd>{{ currency.format(delivery) }}</dd></div>
            <div class="cart__total"><dt>합계</dt><dd>{{ currency.format(goods + delivery) }}</dd></div>
          </dl>
          <UIButton block size="lg" @click="order">주문하기</UIButton>
        </template>
      </UIDrawer>
    </header>

    <main class="shop-page">
      <UIBreadcrumb :items="location" label="상품 위치" />

      <div class="shop-product">
        <UICarousel v-model="picture" class="shop-pictures" :slides="pictures" label="상품 사진">
          <template #slide="{ slide }">
            <UIImage class="shop-picture" :src="slide.src" :alt="slide.title" />
          </template>
        </UICarousel>

        <section class="shop-buy" aria-labelledby="flower-shop-title">
          <div class="shop-title">
            <UIBadge tone="accent">이번 주 꽃</UIBadge>
            <h1 id="flower-shop-title">분홍 작약 꽃다발</h1>
            <p>오늘 새벽 농장에서 온 작약을 꽃봉오리일 때 보냅니다. 받은 다음 날부터 천천히 핍니다.</p>
            <div class="shop-score">
              <UIRating model-value="5" :options="scores" readonly size="sm" label="평균 평점" />
              <span>후기 128개</span>
            </div>
          </div>

          <UIFormField label="크기"><UIRadioGroup v-model="size" variant="card" :options="sizes" /></UIFormField>
          <UIFormField label="포장"><UIRadioGroup v-model="wrap" variant="segmented" :options="wraps" /></UIFormField>
          <div class="shop-fields">
            <UIFormField label="받는 날"><UIDateField v-model="arrival" picker :min="firstDay" :max="lastDay" /></UIFormField>
            <UIFormField label="수량"><UISpinButton v-model="count" min="1" max="9" /></UIFormField>
          </div>

          <div class="shop-bar">
            <output class="shop-total" aria-label="합계">{{ currency.format(total) }}</output>
            <UIToggleButton v-model="liked" :icon="Heart" size="lg" variant="outline" label="관심 상품" />
            <UIButton class="shop-add" size="lg" :icon="ShoppingBag" :disabled="!sellable" @click="addBouquet">담기</UIButton>
          </div>
          <p class="shop-note"><Truck aria-hidden="true" />{{ currency.format(freeDelivery) }} 이상이면 배송비가 없습니다.</p>

          <UIAccordion v-model="opened" :items="details" type="single" collapsible>
            <template #panel="{ item }">{{ details.find(detail => detail.value === item.value)?.text }}</template>
          </UIAccordion>
        </section>
      </div>

      <section class="shop-others" aria-labelledby="flower-shop-others">
        <h2 id="flower-shop-others">함께 많이 담는 상품</h2>
        <ul>
          <UICard v-for="item in others" :key="item.id" as="li" :title="item.name" :description="currency.format(item.price)">
            <template #media><UIImage class="shop-thumbnail" :src="item.image" :alt="item.alt" /></template>
            <template v-if="item.fresh" #actions><UIBadge>새 상품</UIBadge></template>
            <template #footer>
              <UIButton variant="soft" block :aria-label="`${item.name} 담기`"
                @click="put({ id: item.id, name: item.name, detail: '기본 구성', image: item.image, price: item.price }, 1)">담기</UIButton>
            </template>
          </UICard>
        </ul>
      </section>
    </main>
  </UIThemeProvider>
</template>

<style scoped>
.flower-shop {
  container: flower-shop / inline-size;
  min-block-size: 100%;
  background: var(--opus-color-surface);
}

.shop-header {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-md);
  padding: var(--opus-space-sm) var(--opus-space-xl);
  border-block-end: 1px solid var(--opus-color-divider);
  background: var(--opus-color-surface);
}

.shop-brand { font-size: var(--opus-font-size-title); font-weight: var(--opus-font-weight-semibold); }

.shop-page {
  display: grid;
  gap: var(--opus-space-xl);
  max-inline-size: 72rem;
  margin-inline: auto;
  padding: var(--opus-space-lg) var(--opus-space-xl) var(--opus-space-3xl);
}

.shop-product { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: start; gap: var(--opus-space-2xl); }
.shop-pictures { position: sticky; inset-block-start: 5.5rem; inline-size: 100%; }
.shop-picture { inline-size: 100%; aspect-ratio: 1; }

.shop-buy { display: grid; gap: var(--opus-space-lg); min-inline-size: 0; }
.shop-title { display: grid; justify-items: start; gap: var(--opus-space-sm); }
.shop-title h1 { margin: 0; font-size: 2.25rem; font-weight: var(--opus-font-weight-semibold); line-height: 1.2; letter-spacing: -0.02em; }
.shop-title p { margin: 0; color: var(--opus-color-text-muted); }
.shop-score { display: flex; align-items: center; gap: var(--opus-space-sm); color: var(--opus-color-text-muted); font-size: var(--opus-font-size-caption); }

.shop-fields { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--opus-space-md); }

.shop-bar {
  position: sticky;
  inset-block-end: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  padding-block: var(--opus-space-sm);
  border-block-start: 1px solid var(--opus-color-divider);
  background: var(--opus-color-surface);
}

.shop-total { margin-inline-end: auto; font-size: var(--opus-font-size-heading); font-weight: var(--opus-font-weight-semibold); font-variant-numeric: tabular-nums; }
.shop-add { flex: 0 1 12rem; }

.shop-note { display: flex; align-items: center; gap: var(--opus-space-xs); margin: calc(-1 * var(--opus-space-md)) 0 0; color: var(--opus-color-text-muted); font-size: var(--opus-font-size-caption); }
.shop-note svg { inline-size: 1.25em; block-size: 1.25em; }

.shop-others { display: grid; gap: var(--opus-space-lg); }
.shop-others h2 { margin: 0; font-size: var(--opus-font-size-heading); font-weight: var(--opus-font-weight-semibold); }
.shop-others ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); gap: var(--opus-space-lg); margin: 0; padding: 0; list-style: none; }
.shop-thumbnail { aspect-ratio: 4 / 3; }

.cart { display: grid; gap: var(--opus-space-lg); }
.cart__lines { display: grid; gap: var(--opus-space-md); margin: 0; padding: 0; list-style: none; }
.cart__lines li { display: grid; grid-template-columns: 4.5rem minmax(0, 1fr) auto; align-items: start; gap: var(--opus-space-xs) var(--opus-space-md); }
.cart__picture { grid-row: span 2; inline-size: 4.5rem; aspect-ratio: 1; border-radius: var(--opus-radius-md); }
.cart__texts { display: grid; min-inline-size: 0; overflow-wrap: anywhere; }
.cart__texts small { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-caption); }
.cart__count { grid-column: 2; justify-self: start; }
.cart__empty { margin: 0; color: var(--opus-color-text-muted); }
.cart__sum { display: grid; flex: 1 1 100%; gap: var(--opus-space-2xs); margin: 0; }
.cart__sum > div { display: flex; justify-content: space-between; }
.cart__sum dd { margin: 0; font-variant-numeric: tabular-nums; }
.cart__total { font-weight: var(--opus-font-weight-semibold); }

@container flower-shop (inline-size <= 48rem) {
  .shop-header, .shop-page { padding-inline: var(--opus-space-lg); }
  .shop-product { grid-template-columns: minmax(0, 1fr); gap: var(--opus-space-lg); }
  .shop-pictures { position: static; }
  .shop-title h1 { font-size: 1.75rem; }
  .shop-bar { margin-inline: calc(-1 * var(--opus-space-lg)); padding-inline: var(--opus-space-lg); }
}
</style>
