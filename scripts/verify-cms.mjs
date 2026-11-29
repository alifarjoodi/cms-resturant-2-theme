import { readConfig, configurationError } from '../src/config.js';
import { CmsClient } from '../src/cms.js';
import { settingsFor } from '../src/render.js';

try {
  const config = readConfig();
  if (config.demo) throw new Error('Set DEMO_MODE=false to verify a real CMS connection.');
  const problem = configurationError(config);
  if (problem) throw new Error(problem);

  const client = new CmsClient(config);
  const site = await client.getSite();
  if (site.type !== 'store' || !site.blocks?.includes('productGrid')) {
    throw new Error('The CMS site must be a store with productGrid enabled.');
  }

  const locale = site.defaultLocale;
  const home = await client.getHomePage(site, locale);
  const menu = await client.bySlug('pages', 'menu', locale, { depth: 2 });
  for (const [route, page] of [['/', home], ['/menu', menu ?? home]]) {
    const grid = page?.layout?.find((block) => block?.blockType === 'productGrid');
    if (grid?.mode !== 'cafe') {
      throw new Error(`${route}: publish a page with a productGrid in cafe mode and bind it to home if it is the home page.`);
    }
    const products = await client.productsForBlock(grid, site, locale, settingsFor(site));
    if (!products.length) throw new Error(`${route}: the café block returned no published products (${locale}).`);
    console.log(`${route}: ${products.length} published menu products (${locale}).`);
  }
  console.log('CMS and café menu reads verified. No orders were submitted.');
} catch (error) {
  console.error(`CMS verification failed: ${error.message}`);
  process.exitCode = 1;
}
