import SateeSvg from '@site/static/img/satee-no-fill.svg';
import { Provider } from '.';

export const Satee: Provider = {
  name: 'Satee',
  logo: SateeSvg,
  technologies: [
    {
      technology: 'JavaScript',
      vendorOfficial: true,
      href: 'https://github.com/satee-dev/satee-openfeature-provider-node',
      category: ['Server'],
    },
    {
      technology: 'JavaScript',
      vendorOfficial: true,
      href: 'https://github.com/satee-dev/satee-openfeature-provider-web',
      category: ['Client'],
    },
    {
      technology: 'Ruby',
      vendorOfficial: true,
      href: 'https://github.com/satee-dev/satee-openfeature-provider-ruby',
      category: ['Server'],
    },
  ],
};
