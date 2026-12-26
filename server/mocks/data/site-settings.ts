import type { components } from '#shared/types/api'

export const siteSettings: components['schemas']['SiteSettings'] = {
  phone: {
    e164: '+79535770304',
    formatted: '+7 953 577 03 04',
  },
  email: 'info@letta.ru',
  emailWholesale: 'opt@letta.ru',
  workingHours: 'Ежедневно с 10:00 до 22:00',
  socials: [],
  marketplaces: [],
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
    address: 'Россия, Нижний Новгород',
  },
}
