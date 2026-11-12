import type { components } from '#shared/types/api'

const IMAGES = '/images/reviews'

const productImage: components['schemas']['Image'] = {
  src: `${IMAGES}/product.jpg`,
  width: 1044,
  height: 1046,
  alt: 'Тумба прикроватная LETTA в интерьере спальни',
}

const photos: components['schemas']['Image'][] = [1, 2, 3, 4].map(n => ({
  src: `${IMAGES}/photo-${n}.jpg`,
  width: 285,
  height: 369,
  alt: `Фотография покупателя ${n} — мебель LETTA в интерьере`,
}))

const avatar: components['schemas']['Image'] = {
  src: `${IMAGES}/avatar.webp`,
  width: 156,
  height: 156,
  alt: '',
}

export const ratings: components['schemas']['RatingSummary'][] = [
  { source: 'yandex', label: 'Яндекс', score: 5.0 },
  { source: 'wildberries', label: 'Wildberries', score: 5.0 },
  { source: 'ozon', label: 'Ozon', score: 4.9 },
]

export const reviews: components['schemas']['Review'][] = [
  {
    id: 'review-1',
    author: 'Кирилл Х.',
    avatar,
    rating: 5,
    publishedAt: '2024-08-04',
    text: 'Ну так-то тумба неплохая, но повозились немного со сборкой и фасады не вровень в итоге стоят. Присадки совпадали только с 1-й стороны. Но за свои деньги думаю товар неплохой, для тех кто часто собирает думаю трудностей не было бы). Отличный стол! Пришёл быстро, очень хорошо упакован. Никаких дефектов. Красивый, ящики хорошо закрываются и открываются. Рекомендую продавца. Рекомендую к покупке.',
    product: { name: 'Тумба прикроватная LETTA', slug: 'tumba-prikrovatnaya-letta', image: productImage },
    photos,
  },
  {
    id: 'review-2',
    author: 'Анна М.',
    avatar,
    rating: 5,
    publishedAt: '2024-07-19',
    text: 'Заказывала комод в детскую. Пришёл на день раньше срока, упаковка целая, все детали на месте и промаркированы. Собрала сама за полтора часа по инструкции. Ящики ходят мягко, ничего не перекашивает. Цвет полностью совпал с фотографией на сайте.',
    product: { name: 'Комод LETTA 5 ящиков', slug: 'komod-letta-5-yashchikov', image: productImage },
    photos: photos.slice(0, 3),
  },
  {
    id: 'review-3',
    author: 'Сергей В.',
    avatar,
    rating: 4,
    publishedAt: '2024-06-28',
    text: 'Брал стеллаж-перегородку для зонирования студии. Смотрится ровно так, как на картинке, конструкция устойчивая даже без крепления к стене. Единственное — я бы добавил в комплект пару запасных заглушек, одну потерял при сборке.',
    product: { name: 'Стеллаж-перегородка LETTA', slug: 'stellazh-peregorodka-letta', image: productImage },
    photos: photos.slice(0, 2),
  },
]

export const reviewsTotal = 98
