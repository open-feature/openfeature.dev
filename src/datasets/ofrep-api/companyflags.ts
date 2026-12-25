import CompanyFlagsSvg from '@site/static/img/companyflags-no-fill.svg';
import { OFREP_API } from '.';

export const CompanyFlags: OFREP_API = {
  name: 'CompanyFlags',
  logo: CompanyFlagsSvg,
  description:
    'CompanyFlags implements OFREP single and bulk evaluation, with values that tenants inherit from their parent and change events over SSE.',
  href: 'https://company-flags.com/reference/api/ofrep',
  vendorOfficial: true,
};
