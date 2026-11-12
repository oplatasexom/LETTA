import { describe, expect, it } from 'vitest'
import { PRODUCT_FORMS, pluralRu, withPlural } from './plural'

describe('pluralRu', () => {
  it('выбирает форму по последней цифре', () => {
    expect(pluralRu(1, PRODUCT_FORMS)).toBe('товар')
    expect(pluralRu(2, PRODUCT_FORMS)).toBe('товара')
    expect(pluralRu(4, PRODUCT_FORMS)).toBe('товара')
    expect(pluralRu(5, PRODUCT_FORMS)).toBe('товаров')
    expect(pluralRu(9, PRODUCT_FORMS)).toBe('товаров')
  })

  it('второй десяток идёт особняком — здесь ломается наивная реализация', () => {
    expect(pluralRu(11, PRODUCT_FORMS)).toBe('товаров')
    expect(pluralRu(12, PRODUCT_FORMS)).toBe('товаров')
    expect(pluralRu(14, PRODUCT_FORMS)).toBe('товаров')
    expect(pluralRu(19, PRODUCT_FORMS)).toBe('товаров')
  })

  it('после второго десятка правило снова по последней цифре', () => {
    expect(pluralRu(21, PRODUCT_FORMS)).toBe('товар')
    expect(pluralRu(22, PRODUCT_FORMS)).toBe('товара')
    expect(pluralRu(25, PRODUCT_FORMS)).toBe('товаров')
    expect(pluralRu(101, PRODUCT_FORMS)).toBe('товар')
    expect(pluralRu(111, PRODUCT_FORMS)).toBe('товаров')
    expect(pluralRu(114, PRODUCT_FORMS)).toBe('товаров')
    expect(pluralRu(121, PRODUCT_FORMS)).toBe('товар')
  })

  it('ноль — множественное число', () => {
    expect(pluralRu(0, PRODUCT_FORMS)).toBe('товаров')
  })

  it('withPlural склеивает число с формой', () => {
    expect(withPlural(1, PRODUCT_FORMS)).toBe('1 товар')
    expect(withPlural(33, PRODUCT_FORMS)).toBe('33 товара')
  })
})
