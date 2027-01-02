import PaymosSvg from '@site/static/img/paymos-no-fill.svg';
import { Hook } from '.';

export const Paymos: Hook = {
  name: 'Paymos',
  logo: PaymosSvg,
  description: 'Enrich feature flag evaluation context with settled Paymos crypto payment entitlements',
  technologies: [
    {
      technology: 'JavaScript',
      vendorOfficial: true,
      href: 'https://github.com/Paymos-labs/openfeature-paymos',
      category: ['Server'],
    },
  ],
};
