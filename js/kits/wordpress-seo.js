// Page copy for the WordPress tools. Plain, specific, no claims the tools cannot back.
const SENT = ['What is sent to your servers?', 'Only the web address you type. Our checker opens that address, reads the public page the way any visitor or search engine would, and sends the findings back to your screen. Nothing is saved, there is no account, and we do not read anything that needs a login.'];
const LIMITS = ['Why can some sites not be checked?', 'A few sites block automated visits, and some hide their WordPress files behind a CDN or security plugin. We do not try to get past either. If a check fails, try again in a minute or test a different page of the same site.'];
const SEE = ['Does it need access to the site?', 'No. It only reads what any visitor\'s browser receives. It cannot see anything behind a login, and it changes nothing on the site.'];

export const WP_SEO = {
  'wordpress-theme-detector': {
    title: 'WordPress Theme Detector: Find a Site\'s Theme | Ecom Swift LLC',
    description: 'WordPress theme detector: find out which theme any WordPress site uses, its version, author and parent theme, and whether it is free on WordPress.org.',
    h1: 'WordPress Theme Detector',
    intro: 'WordPress theme detector: enter any website address to see which WordPress theme it runs. The detector reads the theme folder and its style sheet header, then shows the theme name, version, author and parent theme, and checks WordPress.org to tell you whether the theme is free or a premium or custom one. It is free and needs no account.',
    steps: ['Type or paste the website address, for example techcrunch.com.', 'Press Detect theme.', 'Read the theme name, version and whether it is a child theme, then open the theme page.'],
    faq: [
      ['How does the WordPress theme detector work?', 'Every WordPress theme loads its style sheet and scripts from a folder named after the theme. The detector finds that folder in the public page, reads the header of the theme\'s style.css file, which lists its name, author and version, and looks the theme up on WordPress.org.'],
      ['What is a child theme?', 'A child theme sits on top of a parent theme and holds a site\'s own changes, so the parent can be updated safely. When the detector finds one it shows both and tells you which parent theme the site is built on.'],
      ['Why does it say the theme is not on WordPress.org?', 'Premium themes sold on marketplaces, themes made for one client and heavily changed themes are not listed on WordPress.org. The detector shows the name and author from the theme\'s own header instead.'],
      ['Why can I not see a theme for some sites?', 'Some sites are not WordPress, some serve their theme files from another address, and some hide the folder name with a security or caching plugin. The tool tells you when it cannot find one.'],
      ['Can I use the same theme on my own site?', 'Free themes can be installed from Appearance > Themes in your WordPress admin. Premium themes have to be bought from their author, and the detector shows the author link when the theme publishes one.'],
      SEE, SENT, LIMITS,
    ],
    related: ['wordpress-plugin-detector', 'wordpress-version-checker', 'website-cms-detector', 'website-speed-checker'],
  },
  'wordpress-plugin-detector': {
    title: 'WordPress Plugin Detector: Site Plugins | Ecom Swift LLC',
    description: 'WordPress plugin detector: list the plugins a WordPress site loads, with versions, active installs, ratings and whether an update is available.',
    h1: 'WordPress Plugin Detector',
    intro: 'WordPress plugin detector: enter any website address to see which plugins it uses. The detector lists the plugins whose files load on the page, shows the version in use, looks each one up on WordPress.org for installs and rating, and flags plugins that are behind the latest release. It is free and needs no account.',
    steps: ['Type or paste the website address.', 'Press Find plugins.', 'Read the list, starting with any plugin marked as having an update.'],
    faq: [
      ['How does the WordPress plugin detector work?', 'Plugins that add styles, scripts or images to a page load them from a folder named after the plugin. The detector finds those folders in the public page, reads the version attached to each file and looks every plugin up on WordPress.org.'],
      ['Does it find every plugin?', 'No. It only sees plugins that load files on the page you test. Plugins that work behind the scenes, such as backup or security plugins, often leave no trace. Test a few pages, such as the home page and a product page, to see more.'],
      ['What does "update available" mean?', 'The version found on the page is older than the latest version listed on WordPress.org. Old plugin versions are a common cause of security problems, so this is worth checking on your own site.'],
      ['Why is a plugin marked as not on WordPress.org?', 'Premium plugins, plugins made for one site and plugins that were removed from the directory are not listed. The folder name is shown so you can search for it.'],
      ['What do active installs mean?', 'It is the rough number of sites that run the plugin right now, as reported by WordPress.org. Large numbers show a plugin is widely used, not that it is right for you.'],
      ['Can I find the plugins behind a WooCommerce store?', 'Yes. WooCommerce stores load many plugin files, so the list is often long. Add the detector to your research before you pick a bundle, review or page builder plugin.'],
      SEE, SENT, LIMITS,
    ],
    related: ['wordpress-theme-detector', 'wordpress-version-checker', 'website-speed-checker', 'website-seo-checker'],
  },
  'wordpress-version-checker': {
    title: 'WordPress Version Checker: Is It WordPress? | Ecom Swift LLC',
    description: 'WordPress version checker: find out if a site runs WordPress, which version, whether it is current, plus its theme, plugin count and WooCommerce.',
    h1: 'WordPress Version Checker',
    intro: 'WordPress version checker: enter any website address to see whether it runs WordPress and which version. The checker reads the public page, compares the version with the current WordPress release, and summarises the theme, the number of plugins, WooCommerce and the REST API. It is free and needs no account.',
    steps: ['Type or paste the website address.', 'Press Check site.', 'Read whether it is WordPress, the version and whether an update is due.'],
    faq: [
      ['How does the WordPress version checker work?', 'WordPress announces its version in a meta tag and adds it to the core files it loads. The checker reads both from the public page and compares the number with the current release from WordPress.org.'],
      ['Why does it say the version could not be found?', 'Many sites hide the version on purpose, or serve files through a cache or CDN that removes it. The site can still be WordPress, and the tool says so when other signs show it.'],
      ['Is an old WordPress version a problem?', 'Older versions stop receiving fixes, including security fixes, so keeping WordPress current matters. Always back up the site before you update.'],
      ['How do I check my own WordPress version?', 'Log in to your admin, open Dashboard > Updates, and the version is shown at the top. The checker shows what the public sees.'],
      ['Does it work for WooCommerce stores?', 'Yes. WooCommerce runs on WordPress, so a store is reported as WordPress with WooCommerce noted.'],
      ['How is this different from the platform detector?', 'The platform detector tells you which platform a site uses from more than 50 options. This checker goes further for WordPress sites and adds version, theme and plugin details.'],
      SEE, SENT, LIMITS,
    ],
    related: ['wordpress-theme-detector', 'wordpress-plugin-detector', 'website-cms-detector', 'website-status-checker'],
  },
  'wordpress-salt-generator': {
    title: 'WordPress Salt Generator: wp-config Keys | Ecom Swift LLC',
    description: 'WordPress salt generator: create fresh random authentication keys and salts for wp-config.php in your browser. Copy or download them. Nothing is sent.',
    h1: 'WordPress Salt Generator',
    intro: 'WordPress salt generator: create the eight authentication keys and salts that go in your wp-config.php file. They are made in your browser with secure random numbers, so nothing is sent or stored anywhere. Copy them or download them as a file, then paste them over the old ones.',
    steps: ['Choose the length and the format you need.', 'Press Generate again if you want a new set, then press Copy.', 'Open wp-config.php and replace the eight existing lines with the new ones.'],
    faq: [
      ['What are WordPress salts and keys?', 'They are random strings in wp-config.php that WordPress uses to protect login cookies. There are four keys and four salts, and together they make stolen or guessed cookies useless.'],
      ['Where do I paste them?', 'Open wp-config.php in the root folder of your site and find the block of eight define lines named AUTH_KEY to NONCE_SALT. Replace the whole block with the new lines and save the file.'],
      ['What happens when I change them?', 'Everyone who is logged in, including you, is signed out and has to log in again. That is useful if you think a login cookie was stolen, and harmless otherwise.'],
      ['How often should I change them?', 'There is no fixed rule. Change them after a hack, when a user leaves who had admin access, or when you move a site and want to start clean.'],
      ['Are the values really random?', 'Yes. They come from your browser\'s secure random number generator, and every character is equally likely. The tool never uses a predictable source.'],
      ['Is anything sent to a server?', 'No. The values are made in your browser and are not saved. Reload the page and they are gone.'],
      ['Which characters can appear in a value?', 'Letters, numbers and common punctuation. Quote marks, backslashes and backticks are left out, so a value is safe inside a single-quoted PHP string.'],
    ],
    related: ['wordpress-version-checker', 'wordpress-theme-detector', 'store-policy-generator', 'website-status-checker'],
  },
};
