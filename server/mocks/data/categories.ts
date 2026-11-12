import type { components } from '#shared/types/api'

const IMAGES = '/images/categories'

/* ------------------------------------------------------------------ */
/* Дерево каталога                                                     */
/* ------------------------------------------------------------------ */

export const catalogCategories: components['schemas']['Category'][] = [
  { id: 'cat-veshalki', slug: 'veshalki', name: 'Вешалки' },
  {
    id: 'cat-stoly',
    slug: 'stoly',
    name: 'Столы',
    childrenTitle: 'Вид столов',
    children: [
      { id: 'cat-stoly-pismennye', slug: 'stoly-pismennye', name: 'Письменные' },
      { id: 'cat-stoly-obedennye', slug: 'stoly-obedennye', name: 'Обеденные' },
      { id: 'cat-stoly-zhurnalnye', slug: 'stoly-zhurnalnye', name: 'Журнальные' },
    ],
  },
  { id: 'cat-komody', slug: 'komody', name: 'Комоды' },
  { id: 'cat-tumby', slug: 'tumby', name: 'Тумбы' },
  { id: 'cat-stellazhi', slug: 'stellazhi', name: 'Стеллажи' },
  { id: 'cat-shkafy', slug: 'shkafy', name: 'Шкафы' },
  { id: 'cat-kresla', slug: 'kresla', name: 'Кресла' },
  { id: 'cat-obuvnicy', slug: 'obuvnicy', name: 'Обувницы' },
  { id: 'cat-korobki', slug: 'korobki-dlya-hraneniya', name: 'Коробки для хранения' },
  { id: 'cat-polki', slug: 'polki', name: 'Полки' },
  { id: 'cat-matrasy', slug: 'matrasy', name: 'Матрасы' },
]

/* ------------------------------------------------------------------ */
/* Витрина главной                                                     */
/* ------------------------------------------------------------------ */

export const featuredCategories: components['schemas']['Category'][] = [
  {
    id: 'cat-1',
    slug: 'veshalki',
    name: 'Вешалки',
    featured: true,
    productCount: 24,
    image: { src: `${IMAGES}/veshalki.jpg`, width: 760, height: 720, alt: 'Настенная вешалка LETTA с зеркалом в прихожей' },
  },
  {
    id: 'cat-2',
    slug: 'stoly',
    name: 'Столы',
    featured: true,
    productCount: 38,
    image: { src: `${IMAGES}/stoly.jpg`, width: 760, height: 720, alt: 'Письменный стол LETTA с тумбой и ящиками' },
  },
  {
    id: 'cat-3',
    slug: 'komody-i-tumby',
    href: '/catalog?category=komody&category=tumby',
    name: 'Комоды и тумбы',
    featured: true,
    productCount: 46,
    image: { src: `${IMAGES}/komody-i-tumby.jpg`, width: 760, height: 720, alt: 'Прикроватная тумба LETTA в отделке дуб крафт' },
  },
  {
    id: 'cat-4',
    slug: 'stellazhi',
    name: 'Стеллажи',
    featured: true,
    productCount: 31,
    image: { src: `${IMAGES}/stellazhi.jpg`, width: 1170, height: 720, alt: 'Стеллаж LETTA в гостиной с диваном' },
  },
  {
    id: 'cat-5',
    slug: 'obuvnicy',
    name: 'Обувницы',
    featured: true,
    productCount: 19,
    image: { src: `${IMAGES}/obuvnicy.jpg`, width: 1170, height: 720, alt: 'Обувница LETTA со скамьёй в прихожей' },
  },
  {
    id: 'cat-6',
    slug: 'shkafy',
    name: 'Шкафы',
    featured: true,
    productCount: 27,
    image: { src: `${IMAGES}/shkafy.jpg`, width: 760, height: 720, alt: 'Распашной шкаф LETTA дуб крафт в спальне' },
  },
  {
    id: 'cat-7',
    slug: 'detskaya-mebel',
    href: '/catalog?collection=detskie',
    name: 'Детская мебель',
    featured: true,
    productCount: 22,
    image: { src: `${IMAGES}/detskaya-mebel.jpg`, width: 760, height: 720, alt: 'Детский стеллаж LETTA с игрушками и корзинами' },
  },
  {
    id: 'cat-8',
    slug: 'dlya-biznesa',
    href: '/catalog?collection=dlya-ofisa',
    name: 'Для бизнеса',
    featured: true,
    productCount: 15,
    image: { src: `${IMAGES}/dlya-biznesa.jpg`, width: 760, height: 720, alt: 'Рабочее место с компьютерным столом LETTA' },
  },
]

/* ------------------------------------------------------------------ */
/* Справочники фильтров                                                */
/* ------------------------------------------------------------------ */

export const collections = [
  { slug: 'dlya-ofisa', name: 'Для офиса' },
  { slug: 'gostinye', name: 'Гостиные' },
  { slug: 'spalni', name: 'Спальни' },
  { slug: 'detskie', name: 'Детские' },
  { slug: 'prihozhie', name: 'Прихожие' },
] as const

export const colorOptions: components['schemas']['ColorOption'][] = [
  { code: 'white', name: 'белый', hex: '#f5f5f5' },
  { code: 'black', name: 'черный', hex: '#1f1f1f' },
  { code: 'walnut', name: 'орех', hex: '#6b4a2f' },
  { code: 'grey', name: 'серый', hex: '#8d8d8d' },
  { code: 'oak', name: 'дуб', hex: '#b98b57' },
  { code: 'oak-sonoma', name: 'дуб сонома', hex: '#d3b58c' },
]

export const flatCategories = catalogCategories.flatMap(category => [
  category,
  ...(category.children ?? []),
])
