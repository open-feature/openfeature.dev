import type { ComponentType, SVGProps } from 'react';
import { Category, EcosystemElement, Technology } from '../types';
import { ABTasty } from './abtasty';
import { Ageris } from './ageris';
import { AwsSSM } from './awsssm';
import { AzureAppConfiguration } from './azure-app-configuration';
import { Bucketeer } from './bucketeer';
import { CloudBees } from './cloudbees';
import { Cloudflare } from './cloudflare';
import { ConfigCat } from './configcat';
import { ConfigDirector } from './configdirector';
import { Datadog } from './datadog';
import { DevCycle } from './devcycle';
import { Dif } from './dif';
import { EnvVar } from './env-var';
import { Feat } from './feat';
import { Flagd } from './flagd';
import { Flagtide } from './flagtide';
import { FirebaseRemoteConfig } from './firebase-remote-config';
import { Flagsmith } from './flagsmith';
import { Flipswitch } from './flipswitch';
import { Flipt } from './flipt';
import { Goff } from './goff';
import { Harness } from './harness';
import { Hyphen } from './hyphen';
import { Kameleoon } from './kameleoon';
import { LaunchDarkly } from './launchdarkly';
import { MDBRules } from './mdb-rules';
import { Mixpanel } from './mixpanel';
import { PostHog } from './posthog';
import { Prefab } from './prefab';
import { Railflag } from './railflag';
import { Reflag } from './reflag';
import { Rollgate } from './rollgate';
import { Satee } from './satee';
import { Split } from './split';
import { Switchbox } from './switchbox';
import { Unleash } from './unleash';
import { Statsig } from './statsig';
import { FeatBit } from './featbit';
import { Featureflip } from './featureflip';
import { Featurevisor } from './featurevisor';
import { UserDefaults } from './user-defaults';
import { GrowthBook } from './growthbook';
import { MultiProvider } from './multi-provider';
import { Hypertune } from './hypertune';
import { Confidence } from './confidence';
import { Nona } from './nona';
import { Flagward } from './flagward';
import { ConfigBee } from './configbee';
import { Vercel } from './vercel';
import { Tggl } from './tggl';
import { Togul } from './togul';
import { OFREP } from './ofrep';
import { VWO } from './vwo';
import { SDKS } from '../sdks';
import { Intellitoggle } from './intellitoggle';
import { OctopusDeploy } from './octopus-deploy';
import { Optimizely } from './optimizely';
import { Pendo } from './pendo';
import { Superposition } from './superposition';

const childTechnologyMap = SDKS.reduce(
  (acc, sdk) => {
    if (sdk.parentTechnology && !sdk.skipParentTechnologyProviders) {
      const key = `${sdk.category}:${sdk.parentTechnology}`;
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(sdk.technology);
    }
    return acc;
  },
  {} as Record<string, Technology[]>,
);

export const PROVIDERS: Provider[] = [
  ABTasty,
  Ageris,
  AwsSSM,
  AzureAppConfiguration,
  Bucketeer,
  CloudBees,
  Cloudflare,
  Confidence,
  ConfigBee,
  ConfigCat,
  ConfigDirector,
  Datadog,
  DevCycle,
  Dif,
  EnvVar,
  Feat,
  FeatBit,
  Featureflip,
  Featurevisor,
  FirebaseRemoteConfig,
  Flagd,
  Flagsmith,
  Flipswitch,
  Flipt,
  Goff,
  Harness,
  Hyphen,
  Hypertune,
  Kameleoon,
  LaunchDarkly,
  MDBRules,
  Mixpanel,
  PostHog,
  Prefab,
  Railflag,
  Reflag,
  Rollgate,
  Satee,
  Split,
  Statsig,
  Switchbox,
  Unleash,
  UserDefaults,
  Vercel,
  GrowthBook,
  MultiProvider,
  Nona,
  Tggl,
  Togul,
  OFREP,
  VWO,
  Intellitoggle,
  OctopusDeploy,
  Optimizely,
  Pendo,
  Superposition,
  Flagward,
  Flagtide,
];

// Map of provider name to technology to child technologies
const PROVIDER_TECHNOLOGY_MAP = PROVIDERS.reduce(
  (acc, provider) => {
    const techMap: Record<string, string[]> = {};

    provider.technologies.forEach(({ technology, parentTechnology }) => {
      if (parentTechnology) {
        if (!techMap[parentTechnology]) {
          techMap[parentTechnology] = [];
        }
        techMap[parentTechnology].push(technology);
      }
    });

    if (Object.keys(techMap).length > 0) {
      acc[provider.name] = techMap;
    }

    return acc;
  },
  {} as Record<string, Record<string, string[]>>,
);

export const ECOSYSTEM_PROVIDERS: EcosystemElement[] = PROVIDERS.map((provider) => {
  return provider.technologies.map(
    ({ category, href, technology, parentTechnology, vendorOfficial }): EcosystemElement => {
      // Create a list of supported technologies for a provider, for example: a base Web Provider will power React / Angular SDKs.
      // Filter out creating multiple entries for if a provider has a child provider for the base web provider.
      const allTechnologies = [technology, parentTechnology].filter(Boolean);
      const key = `${category[0]}:${technology}`;
      if (childTechnologyMap[key]) {
        allTechnologies.push(
          ...childTechnologyMap[key].filter((t) => {
            return !PROVIDER_TECHNOLOGY_MAP[provider.name]?.[technology]?.includes(t);
          }),
        );
      }

      return {
        vendor: provider.name,
        title:
          technology === 'JavaScript' || parentTechnology === 'JavaScript'
            ? `${provider.name} ${technology} ${category[0] === 'Client' ? 'Web' : 'Node.js'} Provider`
            : `${provider.name} ${technology} ${category} Provider`,
        description: !provider.description
          ? createDefaultDescription(provider.name, vendorOfficial)
          : typeof provider.description === 'string'
            ? provider.description
            : provider.description(vendorOfficial),
        type: 'Provider',
        logo: provider.logo,
        href,
        allTechnologies,
        technology,
        parentTechnology,
        vendorOfficial,
        category,
      };
    },
  );
}).flat();

function createDefaultDescription(vendor: string, official: boolean): string {
  return official
    ? `The official ${vendor} provider for OpenFeature`
    : `A community-maintained ${vendor} provider for OpenFeature`;
}

export type Provider = {
  name: string;
  logo: ComponentType<SVGProps<SVGSVGElement>>;
  technologies: Array<{
    technology: Technology;
    parentTechnology?: Technology;
    vendorOfficial: boolean;
    href: string;
    category: Category[];
  }>;
  description?: string | ((vendorSupported: boolean) => string);
  excludeFromLandingPage?: boolean;
};
