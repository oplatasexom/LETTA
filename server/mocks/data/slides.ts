import type { components } from '#shared/types/api'

const IMAGES = '/images/interiors'

export const heroSlides: components['schemas']['Slide'][] = [
  {
    id: 'slide-1',
    image: {
      src: `${IMAGES}/home-office-desk.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Домашний кабинет с белым письменным столом и тумбой LETTA',
    },
  },
  {
    id: 'slide-2',
    image: {
      src: `${IMAGES}/hallway-beige-set.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Прихожая LETTA с зеркалом, вешалкой и обувной тумбой',
    },
  },
  {
    id: 'slide-3',
    image: {
      src: `${IMAGES}/wardrobe-oak.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Двухдверный шкаф LETTA в отделке дуб крафт с прикроватной тумбой',
    },
  },
  {
    id: 'slide-4',
    image: {
      src: `${IMAGES}/hallway-beige-set.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Комплект мебели для прихожей LETTA в бежевом интерьере',
    },
  },
  {
    id: 'slide-5',
    image: {
      src: `${IMAGES}/wardrobe-oak.jpg`,
      width: 2000,
      height: 2000,
      alt: 'Спальня с распашным шкафом LETTA дуб крафт',
    },
  },
]
