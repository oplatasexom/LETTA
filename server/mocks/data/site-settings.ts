import type { components } from '#shared/types/api'

export const siteSettings: components['schemas']['SiteSettings'] = {
  phone: {
    e164: '+79535770304',
    formatted: '+7 953 577 03 04',
  },
  email: 'info@letta.ru',
  emailWholesale: 'opt@letta.ru',
  workingHours: 'Ежедневно с 10:00 до 22:00',
  socials: [
    { type: 'telegram', url: 'https://t.me/letta' },
    { type: 'whatsapp', url: 'https://wa.me/79535770304' },
    { type: 'vk', url: 'https://vk.com/letta' },
  ],
  marketplaces: [
    { type: 'wildberries', name: 'Wildberries', url: 'https://www.wildberries.ru/' },
    { type: 'ozon', name: 'Ozon', url: 'https://www.ozon.ru/' },
    { type: 'yandex_market', name: 'Яндекс Маркет', url: 'https://market.yandex.ru/' },
  ],
  nav: {
    header: [
      { label: 'Каталог', href: '/catalog' },
      { label: 'Партнерам', href: '/partners' },
      { label: 'Дизайнерам', href: '/partners#designers' },
      { label: 'О нас', href: '/about' },
      { label: 'Схема сборки', href: '/assembly' },
      { label: 'Контакты', href: '/contacts' },
    ],
    footer: [
      {
        title: 'Каталог',
        items: [
          { label: 'Прихожие', href: '/catalog?collection=prihozhie' },
          { label: 'Спальня', href: '/catalog?collection=spalni' },
          { label: 'Гостиная', href: '/catalog?collection=gostinye' },
          { label: 'Детская', href: '/catalog?collection=detskie' },
          { label: 'Кабинет', href: '/catalog?collection=dlya-ofisa' },
        ],
      },
      {
        title: 'Компания',
        items: [
          { label: 'О нас', href: '/about' },
          { label: 'Партнерам', href: '/partners' },
          { label: 'Дизайнерам', href: '/partners#designers' },
          { label: 'Контакты', href: '/contacts' },
        ],
      },
      {
        title: 'Покупателям',
        items: [
          { label: 'Схема сборки', href: '/assembly' },
          { label: 'Доставка и оплата', href: '/delivery' },
          { label: 'Политика конфиденциальности', href: '/privacy' },
        ],
      },
    ],
  },
  legal: {
    companyName: 'ООО «ЛЕТТА»',
    inn: '0000000000',
    ogrn: '0000000000000',
    address: 'Россия, Нижний Новгород',
  },
}
