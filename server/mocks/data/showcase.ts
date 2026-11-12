import type { components } from '#shared/types/api'

const IMAGES = '/images/interiors'

export const showcaseItems: components['schemas']['ShowcaseItem'][] = [
  {
    id: 'showcase-1',
    title: 'Прихожая LETTA белая',
    slug: 'prihozhaya-letta-belaya',
    image: {
      src: `${IMAGES}/hallway-white-set.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Белая прихожая LETTA с вешалкой, полками и обувницей',
    },
  },
  {
    id: 'showcase-2',
    title: 'Стеллаж LETTA дуб',
    slug: 'stellazh-letta-dub',
    image: {
      src: `${IMAGES}/bookcase-window.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Узкий стеллаж LETTA в отделке дуб у окна',
    },
  },
  {
    id: 'showcase-3',
    title: 'Стеллаж-перегородка LETTA',
    slug: 'stellazh-peregorodka-letta',
    image: {
      src: `${IMAGES}/living-room-divider.jpg`,
      width: 1600,
      height: 1600,
      alt: 'Гостиная со стеллажом-перегородкой и комодом LETTA',
    },
  },
  {
    id: 'showcase-4',
    title: 'Детская LETTA белая',
    slug: 'detskaya-letta-belaya',
    image: {
      src: `${IMAGES}/kids-room-white.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Детская комната с комодом, стеллажом и письменным столом LETTA',
    },
  },
  {
    id: 'showcase-5',
    title: 'Комод LETTA 5 ящиков',
    slug: 'komod-letta-5-yashchikov',
    image: {
      src: `${IMAGES}/bedroom-dresser.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Спальня с комодом LETTA на пять ящиков и письменным столом',
    },
  },
  {
    id: 'showcase-6',
    title: 'Стол письменный LETTA',
    slug: 'stol-pismennyy-letta',
    image: {
      src: `${IMAGES}/home-office-desk.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Письменный стол LETTA с тумбой в домашнем кабинете',
    },
  },
  {
    id: 'showcase-7',
    title: 'Прихожая LETTA с зеркалом',
    slug: 'prihozhaya-letta-s-zerkalom',
    image: {
      src: `${IMAGES}/hallway-beige-set.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Прихожая LETTA с настенным зеркалом и тумбой для обуви',
    },
  },
  {
    id: 'showcase-8',
    title: 'Шкаф LETTA дуб крафт',
    slug: 'shkaf-letta-dub-kraft',
    image: {
      src: `${IMAGES}/wardrobe-oak.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Распашной шкаф LETTA дуб крафт с ящиками',
    },
  },
]
