import OFLogo from '@site/static/img/logo-no-fill.svg';
import type { Provider } from '.';

export const OFREP: Provider = {
  name: 'OFREP',
  logo: OFLogo,
  excludeFromLandingPage: true,
  technologies: [
    {
      technology: 'JavaScript',
      category: ['Client'],
      href: 'https://github.com/open-feature/js-sdk-contrib/tree/main/libs/providers/ofrep-web',
      vendorOfficial: true,
    },
    {
      technology: 'JavaScript',
      category: ['Server'],
      href: 'https://github.com/open-feature/js-sdk-contrib/tree/main/libs/providers/ofrep',
      vendorOfficial: true,
    },
    {
      technology: 'Go',
      category: ['Server'],
      href: 'https://github.com/open-feature/go-sdk-contrib/tree/main/providers/ofrep',
      vendorOfficial: true,
    },
    {
      technology: 'Python',
      category: ['Server'],
      href: 'https://github.com/open-feature/python-sdk-contrib/tree/main/providers/openfeature-provider-ofrep',
      vendorOfficial: true,
    },
    {
      technology: '.NET',
      category: ['Server'],
      href: 'https://github.com/open-feature/dotnet-sdk-contrib/tree/main/src/OpenFeature.Providers.Ofrep',
      vendorOfficial: true,
    },
    {
      technology: 'Java',
      category: ['Server'],
      href: 'https://github.com/open-feature/java-sdk-contrib/tree/main/providers/ofrep',
      vendorOfficial: true,
    },
    {
      technology: 'Rust',
      category: ['Server'],
      href: 'https://github.com/open-feature/rust-sdk-contrib/tree/main/crates/ofrep',
      vendorOfficial: true,
    },
    {
      technology: 'PHP',
      category: ['Server'],
      href: 'https://github.com/open-feature/php-sdk-contrib/tree/main/providers/Ofrep',
      vendorOfficial: true,
    },
    {
      technology: 'Ruby',
      category: ['Server'],
      href: 'https://github.com/open-feature/ruby-sdk-contrib/tree/main/providers/openfeature-ofrep-provider',
      vendorOfficial: true,
    },
    {
      technology: 'Kotlin',
      category: ['Client'],
      href: 'https://github.com/open-feature/kotlin-sdk-contrib/tree/main/providers/ofrep',
      vendorOfficial: true,
    },
    {
      technology: 'Swift',
      category: ['Client'],
      href: 'https://github.com/open-feature/ofrep-swift-client-provider',
      vendorOfficial: true,
    },
  ],
};
