import SignpostSvg from '@site/static/img/signpost-no-fill.svg';
import { Provider } from '.';

const href = 'https://app.aldermark.systems/docs/signpost/guide/openfeature';

export const Signpost: Provider = {
  name: 'Signpost',
  logo: SignpostSvg,
  technologies: [
    { technology: 'JavaScript', vendorOfficial: true, href, category: ['Server'] },
    { technology: 'JavaScript', vendorOfficial: true, href, category: ['Client'] },
    { technology: 'Python', vendorOfficial: true, href, category: ['Server'] },
    { technology: 'Go', vendorOfficial: true, href, category: ['Server'] },
    { technology: 'Java', vendorOfficial: true, href, category: ['Server'] },
  ],
};
