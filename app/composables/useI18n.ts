import ar from '~/locales/ar.json'
import en from '~/locales/en.json'

export type LocaleCode = 'ar' | 'en'

type Dictionary = typeof ar

const dictionaries: Record<LocaleCode, Dictionary> = {
  ar,
  en
}

function getNestedValue(obj: unknown, path: string): string | undefined {
  const parts = path.split('.')
  let current: unknown = obj

  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }

  return typeof current === 'string' ? current : undefined
}

export function useI18n() {
  const localeCookie = useCookie<LocaleCode>('findit-locale', {
    default: () => 'ar',
    sameSite: 'lax',
    path: '/'
  })

  const locale = useState<LocaleCode>('findit-locale-state', () => {
    return localeCookie.value === 'en' ? 'en' : 'ar'
  })

  if (localeCookie.value === 'en' || localeCookie.value === 'ar') {
    locale.value = localeCookie.value
  }

  const dir = computed<'rtl' | 'ltr'>(() => (locale.value === 'ar' ? 'rtl' : 'ltr'))

  useHead(() => ({
    htmlAttrs: {
      lang: locale.value,
      dir: dir.value
    }
  }))

  function setLocale(nextLocale: LocaleCode) {
    locale.value = nextLocale
    localeCookie.value = nextLocale
  }

  function toggleLocale() {
    setLocale(locale.value === 'ar' ? 'en' : 'ar')
  }

  function t(key: string): string {
    const activeDict = dictionaries[locale.value]
    return getNestedValue(activeDict, key) ?? getNestedValue(dictionaries.ar, key) ?? key
  }

  return {
    locale: readonly(locale),
    dir,
    setLocale,
    toggleLocale,
    t
  }
}
