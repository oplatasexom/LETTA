export interface paths {
    "/leads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["createLead"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/site-settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getSiteSettings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/slides": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Слайды главного слайдера */
        get: operations["getHeroSlides"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/showcase": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getShowcase"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/faq": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getFaq"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };

        get: operations["getReviews"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/assembly-guides": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Поиск схемы сборки по артикулу
         * @description Страница «Схемы сборки»: пользователь вводит артикул модуля и получает
         *     PDF с инструкцией.
         *
         *     Отсутствие результата — это пустой список и код 200, а НЕ 404: запрос
         *     отработал штатно, просто ничего не нашёл. Возвращать здесь ошибку
         *     значило бы заставлять клиент отличать «не найдено» от «сервис упал».
         */
        get: operations["findAssemblyGuides"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Дерево категорий каталога
         * @description Возвращает дерево целиком: вложенные категории лежат в `children`.
         *     Сайдбар каталога рисует его как есть, а счётчики берёт из `facets`
         *     ответа `/products` — они зависят от остальных выбранных фильтров
         *     и потому не могут жить в самом дереве.
         */
        get: operations["getCategories"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Список товаров с фильтрами
         * @description Состояние фильтров живёт в query-параметрах страницы каталога один в один
         *     с этими — так ссылка на отфильтрованную выдачу шарится и индексируется.
         */
        get: operations["getProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/products/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Карточка товара */
        get: operations["getProduct"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/pages/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Контентная страница (о нас, партнёрам, схема сборки и т.д.) */
        get: operations["getPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        ApiError: {
            /** @description Человекочитаемое сообщение, пригодное для показа пользователю */
            message: string;
            /** @description Машинный код ошибки */
            code?: string;
        };
        FieldError: {
            /** @description Имя поля из запроса */
            field: string;
            message: string;
        };
        ValidationError: components["schemas"]["ApiError"] & {
            errors: components["schemas"]["FieldError"][];
        };
        Image: {
            /** @description Путь относительно корня сайта либо абсолютный URL */
            src: string;
            width: number;
            height: number;
            /** @description Осмысленное описание — используется и для доступности, и для SEO */
            alt: string;
            /** @description Крошечная base64-превьюшка для плавной загрузки */
            lqip?: string;
        };
        /**
         * @description `dealer` — стать дилером, `price_list` — запросить прайс-лист,
         *     `callback` — заказать обратный звонок.
         * @enum {string}
         */
        LeadType: "dealer" | "price_list" | "callback";
        /** @description Откуда пришла заявка. Нужно для сквозной аналитики. */
        LeadSource: {
            /** @description Путь страницы, с которой отправлена форма */
            page?: string;
            referrer?: string;
            utmSource?: string;
            utmMedium?: string;
            utmCampaign?: string;
            utmContent?: string;
            utmTerm?: string;
        };
        LeadRequest: {
            type: components["schemas"]["LeadType"];
            name: string;
            /**
             * @description E.164, только российские номера
             * @example +79535770304
             */
            phone: string;
            /** Format: email */
            email?: string;
            city?: string;
            /** @description Заполняется для `price_list` — из какой карточки товара запрос */
            productSlug?: string;
            comment?: string;
            /**
             * @description Согласие на обработку персональных данных (152-ФЗ). Без него заявка не принимается.
             * @constant
             */
            consent: true;
            source?: components["schemas"]["LeadSource"];
            /**
             * @description Honeypot: поле скрыто от пользователя и должно приходить пустым.
             *
             *     Непустое значение — признак бота. Сервер в этом случае отвечает
             *     обычным `202`, но заявку не сохраняет: ошибка валидации подсказала бы
             *     автору бота, что ловушка обнаружена, и он бы её обошёл.
             *     Поэтому здесь нет ни `maxLength`, ни отдельного кода ответа.
             */
            hp?: string;
        };
        LeadAccepted: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            status: "accepted";
            /** Format: date-time */
            createdAt: string;
        };
        NavItem: {
            label: string;
            href: string;
            /**
             * @description Ссылка ведёт на внешний ресурс — рендерится обычным <a> с
             *     target="_blank", а не через NuxtLink.
             *     Намеренно без `default`: openapi-typescript считает поля со
             *     значением по умолчанию обязательными в ответе, а бэкенд вправе
             *     его не присылать.
             */
            external?: boolean;
        };
        Phone: {
            /**
             * @description Для атрибута href="tel:"
             * @example +79535770304
             */
            e164: string;
            /**
             * @description Как показывать пользователю
             * @example +7 953 577 03 04
             */
            formatted: string;
        };
        Social: {
            /** @enum {string} */
            type: "telegram" | "whatsapp" | "vk" | "ok" | "youtube" | "instagram";
            url: string;
        };
        /** @description Площадка, на которой продаётся мебель LETTA. Выводится в футере. */
        Marketplace: {
            /**
             * @description Определяет, какой логотип подставит фронтенд из public/images/marketplaces.
             *     Новое значение потребует и новой картинки.
             * @enum {string}
             */
            type: "wildberries" | "ozon" | "yandex_market";
            /** @description Читаемое название — уходит в alt и aria-label */
            name: string;
            url: string;
        };
        SiteSettings: {
            phone: components["schemas"]["Phone"];
            /** Format: email */
            email?: string;
            /**
             * Format: email
             * @description Отдельный адрес для оптовых обращений. В макете «Контактов» он
             *     не совпадает с общим: розница и опт приходят разным людям.
             */
            emailWholesale?: string;
            /** @description Режим работы отдела продаж, например «Ежедневно с 10:00 до 22:00» */
            workingHours?: string;
            socials?: components["schemas"]["Social"][];
            marketplaces?: components["schemas"]["Marketplace"][];
            nav: {
                header: components["schemas"]["NavItem"][];
                footer?: {
                    title: string;
                    items: components["schemas"]["NavItem"][];
                }[];
            };
            legal?: {
                companyName?: string;
                inn?: string;
                ogrn?: string;
                address?: string;
            };
        };
        Slide: {
            id: string;
            image: components["schemas"]["Image"];
            title?: string;
            /** @description Куда ведёт слайд, если он кликабельный */
            href?: string;
        };
        ShowcaseItem: {
            id: string;
            title: string;
            /** @description Slug товара для ссылки /catalog/{slug} */
            slug: string;
            image: components["schemas"]["Image"];
        };
        FaqItem: {
            id: string;
            question: string;
            /**
             * @description Пустое значение означает, что текст ещё не согласован.
             *     Такой пункт не попадает в разметку FAQPage.
             */
            answer?: string;
        };
        /** @description Средняя оценка на внешней площадке. */
        RatingSummary: {
            /**
             * @description Определяет логотип, который подставит фронтенд.
             *     Если для значения нет картинки, покажет `label` текстом —
             *     новая площадка не сломает блок.
             * @enum {string}
             */
            source: "yandex" | "wildberries" | "ozon";
            label: string;
            score: number;
            url?: string;
        };
        Review: {
            id: string;
            /** @description Как подписан отзыв, например «Кирилл Х.» */
            author: string;
            avatar?: components["schemas"]["Image"];
            rating: number;
            /** Format: date */
            publishedAt: string;
            text: string;
            /** @description Товар, о котором отзыв */
            product?: {
                name: string;
                slug?: string;
                image: components["schemas"]["Image"];
            };
            /** @description Фотографии покупателя */
            photos?: components["schemas"]["Image"][];
        };
        ContentPage: {
            slug: string;
            title: string;
            seo?: components["schemas"]["Seo"];
            /** @description Блоки контента; тип блока определяет компонент рендера */
            blocks: ({
                type: string;
            } & {
                [key: string]: unknown;
            })[];
        };
        Seo: {
            title?: string;
            description?: string;
            ogImage?: string;
        };
        Money: {
            /**
             * @description Сумма в минорных единицах (копейках)
             * @example 1299000
             */
            amount: number;
            /** @enum {string} */
            currency: "RUB";
        };
        Price: {
            current: components["schemas"]["Money"];
            /** @description Цена до скидки, если есть */
            old?: components["schemas"]["Money"];
        };
        /** @enum {string} */
        Availability: "in_stock" | "on_order" | "out_of_stock";
        AssemblyGuide: {
            /** @description Артикул, по которому схему нашли */
            sku: string;
            title: string;
            /** @description Ссылка на PDF с инструкцией */
            url: string;
            /** @description Размер файла — показывается рядом со ссылкой */
            sizeKb?: number;
        };
        Category: {
            id: string;
            slug: string;
            name: string;
            productCount?: number;
            /**
             * @description Категория показывается плиткой в блоке «Популярные категории»
             *     на главной. Это витринный отбор, а не свойство каталога: в дереве
             *     каталога такие категории ничем не выделены.
             *     Намеренно без `default`: openapi-typescript считает поля со
             *     значением по умолчанию обязательными в ответе.
             */
            featured?: boolean;
            /**
             * @description Заголовок группы фильтра по вложенным видам на странице раздела —
             *     например «Вид столов». Хранится полем, а не собирается из `name`:
             *     русский родительный падеж из именительного не выводится правилом,
             *     и «Вид вешалок» рядом с «Вид полок» пришлось бы чинить руками.
             */
            childrenTitle?: string;
            /**
             * @description Куда ведёт витринная плитка, если это не обычный раздел
             *     `/catalog/{slug}`. Отбор для главной не всегда совпадает с разрезом
             *     каталога: «Комоды и тумбы» — это два раздела сразу, а «Детская
             *     мебель» и «Для бизнеса» вообще не разделы, а готовые решения.
             *     Без этого поля такие плитки вели бы на несуществующие адреса.
             */
            href?: string;
            image?: components["schemas"]["Image"];
            children?: components["schemas"]["Category"][];
        };
        ColorOption: {
            code: string;
            name: string;
            hex?: string;
        };
        Dimensions: {
            width: number;
            depth: number;
            height: number;
            /** @enum {string} */
            unit: "mm";
        };
        ProductSummary: {
            id: string;
            slug: string;
            name: string;
            sku: string;
            price: components["schemas"]["Price"];
            availability: components["schemas"]["Availability"];
            image: components["schemas"]["Image"];
            colors?: components["schemas"]["ColorOption"][];
            /** @description Метка на карточке — «Хит», «Новинка» и т.п. */
            badge?: string;
        };
        Product: components["schemas"]["ProductSummary"] & {
            images: components["schemas"]["Image"][];
            category: components["schemas"]["Category"];
            collection?: string;
            description: string;
            dimensions: components["schemas"]["Dimensions"];
            /** @description Вес в килограммах */
            weight?: number;
            materials?: string[];
            attributes?: {
                name: string;
                value: string;
            }[];
            /**
             * @description Комплект — это отдельный тип товара, а не отдельный раздел:
             *     продаётся он так же и живёт по тому же адресу, но состоит
             *     из нескольких изделий. Намеренно без `default`:
             *     openapi-typescript считает поля со значением по умолчанию
             *     обязательными в ответе.
             * @enum {string}
             */
            kind?: "single" | "set";
            /**
             * @description Что входит в комплект. Заполняется только при `kind: set`.
             *     Элементы описаны как обычные товары: каждый из них можно
             *     купить и отдельно.
             */
            components?: components["schemas"]["ProductSummary"][];
            /**
             * @description Вопросы блока «Часто задаваемые вопросы» на карточке товара.
             *     Часть из них про сам товар («Сколько стоит …?»), поэтому список
             *     приходит вместе с товаром, а не берётся из общего /faq.
             */
            faq?: components["schemas"]["FaqItem"][];
            /** @description PDF со схемой сборки */
            assemblyGuideUrl?: string;
            seo?: components["schemas"]["Seo"];
        };
        PaginationMeta: {
            page: number;
            perPage: number;
            total: number;
            totalPages: number;
        };
        FacetValue: {
            value: string;
            label: string;
            count: number;
        };
        /**
         * @description Доступные значения фильтров и число товаров под каждым.
         *
         *     Счётчик считается со всеми активными фильтрами, КРОМЕ той группы,
         *     к которой относится сам счётчик. Иначе после первого же отмеченного
         *     чекбокса все остальные значения в его группе показали бы 0,
         *     и фильтр стал бы одноразовым.
         */
        Facets: {
            categories?: components["schemas"]["FacetValue"][];
            collections?: components["schemas"]["FacetValue"][];
            colors?: components["schemas"]["FacetValue"][];
            materials?: components["schemas"]["FacetValue"][];
            price?: {
                min: number;
                max: number;
            };
        };
        ProductList: {
            items: components["schemas"]["ProductSummary"][];
            meta: components["schemas"]["PaginationMeta"];
            facets?: components["schemas"]["Facets"];
        };
    };
    responses: {
        /** @description Данные не прошли валидацию */
        ValidationFailed: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ValidationError"];
            };
        };
        /** @description Слишком много заявок с одного адреса */
        TooManyRequests: {
            headers: {
                /** @description Через сколько секунд можно повторить */
                "Retry-After"?: number;
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Ресурс не найден */
        NotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ApiError"];
            };
        };
    };
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    createLead: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LeadRequest"];
            };
        };
        responses: {
            /** @description Заявка принята */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LeadAccepted"];
                };
            };
            422: components["responses"]["ValidationFailed"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    getSiteSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteSettings"];
                };
            };
        };
    };
    getHeroSlides: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Slide"][];
                    };
                };
            };
        };
    };
    getShowcase: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["ShowcaseItem"][];
                    };
                };
            };
        };
    };
    getFaq: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["FaqItem"][];
                    };
                };
            };
        };
    };
    getReviews: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        ratings: components["schemas"]["RatingSummary"][];
                        items: components["schemas"]["Review"][];
                        /** @description Всего отзывов — показывается в счётчике «1 / 98» */
                        total: number;
                    };
                };
            };
        };
    };
    findAssemblyGuides: {
        parameters: {
            query: {
                /** @description Артикул модуля, как он напечатан на упаковке */
                sku: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["AssemblyGuide"][];
                    };
                };
            };
        };
    };
    getCategories: {
        parameters: {
            query?: {
                /**
                 * @description Оставить только витринные категории для блока «Популярные
                 *     категории» на главной. Без параметра приходит всё дерево.
                 */
                featured?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Category"][];
                    };
                };
            };
        };
    };
    getProducts: {
        parameters: {
            query?: {
                page?: number;
                perPage?: number;
                sort?: "popular" | "new" | "price_asc" | "price_desc";
                /**
                 * @description Slug категории; повторяется для нескольких значений.
                 *     В сайдбаре это список чекбоксов, а не переключатель, поэтому массив.
                 *     Дочерняя категория выбирается независимо от родительской:
                 *     `?category=stoly-pismennye` не требует `?category=stoly`.
                 */
                category?: string[];
                /** @description Slug готового решения — «Для офиса», «Гостиные» и т.д. */
                collection?: string[];
                /** @description Коды цветов; повторяется для нескольких значений */
                color?: string[];
                material?: string[];
                /** @description Минимальная цена в копейках */
                priceMin?: number;
                priceMax?: number;
                availability?: components["schemas"]["Availability"];
                /** @description Поисковый запрос по названию и артикулу */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductList"];
                };
            };
        };
    };
    getProduct: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Product"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    getPage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ContentPage"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
}
