import { foldTr, trWord } from '@/lib/turkish'

export const AISLES = [
  'Manav',
  'Et, balık, şarküteri',
  'Süt ve kahvaltılık',
  'Fırın',
  'Kiler',
  'İçecek',
  'Temizlik ve bakım',
  'Diğer',
] as const

export type Aisle = (typeof AISLES)[number]

// Folded stems, matched as whole words with Turkish endings — the same rule
// the sentence parser uses, for the same reason: as a bare substring "et"
// lives inside "ketçap" and "un" inside "limon".
const WORDS: [Aisle, string][] = [
  [
    'Manav',
    'domates biber salatalik sogan sarimsak patates havuc limon marul roka maydanoz dereotu nane ispanak kabak patlican pirasa lahana karnabahar brokoli fasulye bezelye mantar elma armut muz portakal mandalina cilek uzum karpuz kavun avokado sebze meyve yesillik semizotu kereviz',
  ],
  [
    'Et, balık, şarküteri',
    'kiyma tavuk et kusbasi balik somon levrek hamsi kofte sucuk sosis salam pastirma bonfile hindi',
  ],
  [
    'Süt ve kahvaltılık',
    'sut yogurt peynir kasar yumurta tereyagi krema ayran kefir zeytin bal recel labne kaymak',
  ],
  ['Fırın', 'ekmek lavas bazlama simit pide tortilla pogaca galeta yufka'],
  [
    'Kiler',
    'un pirinc bulgur makarna eriste mercimek nohut barbunya seker tuz sirke salca yag zeytinyagi baharat karabiber kimyon pul tarhana irmik misir ketcap mayonez soya ceviz findik badem cikolata biskuvi maya kakao konserve',
  ],
  ['İçecek', 'su maden kola meyvesuyu cay kahve gazoz soda'],
  [
    'Temizlik ve bakım',
    'deterjan sabun sampuan pecete havlu tuvalet bulasik camasir cop bez mendil macun krem ped yumusatici sunger folyo',
  ],
]

const MATCHERS = WORDS.map(
  ([aisle, words]) => [aisle, words.split(' ').map((w) => trWord(w))] as const,
)

/**
 * Where in the shop this is. Of several known words the LAST wins, because in
 * Turkish the head noun comes last: "domates salçası" is a jar in the kiler,
 * "maden suyu" a drink, "tuvalet kağıdı" still household.
 */
export function aisleOf(name: string): Aisle {
  const text = foldTr(name)
  let found: Aisle = 'Diğer'
  let at = -1
  for (const [aisle, matchers] of MATCHERS) {
    for (const re of matchers) {
      const i = text.search(re)
      if (i > at) {
        at = i
        found = aisle
      }
    }
  }
  return found
}
