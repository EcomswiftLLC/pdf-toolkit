// WP_MORE: tools listed in the hub from here; their code lives in js/kits/wpx/ and loads from its own bundle.
import { registerIcons } from '../core.js';
import { mount as m0 } from './wpx/wordpress-child-theme-generator.js';
import { mount as m1 } from './wpx/wordpress-custom-post-type-generator.js';
import { mount as m2 } from './wpx/wordpress-theme-json-generator.js';
import { mount as m3 } from './wpx/wordpress-nginx-config-generator.js';
import { mount as m4 } from './wpx/wordpress-plugin-boilerplate-generator.js';
import { mount as m5 } from './wpx/wordpress-query-generator.js';

registerIcons({
  'x-wordpress-child-theme-generator': '<rect x="3" y="3" width="12" height="12" rx="2"/><path d="M9 15v4a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-4"/>',
  'x-wordpress-custom-post-type-generator': '<rect x="4" y="3" width="16" height="7" rx="2"/><rect x="4" y="14" width="16" height="7" rx="2"/><path d="M8 6.500h.01M8 17.500h.01M11 6.500h5M11 17.500h5"/>',
  'x-wordpress-theme-json-generator': '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.200-.500-1.300.300-2.800 2-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><path d="M8 10h.01M12 7.500h.01M16 10h.01"/>',
  'x-wordpress-nginx-config-generator': '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.500h.01M7 16.500h.01M11 7.500h6M11 16.500h6"/>',
  'x-wordpress-plugin-boilerplate-generator': '<path d="M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3"/>',
  'x-wordpress-query-generator': '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>',
});

const tool = (slug, name, blurb, keywords, mount) => ({ id: slug, slug, name, blurb, keywords, icon: 'x-' + slug, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });
export const WP_MORE = [
  tool('wordpress-child-theme-generator', 'WordPress Child Theme Generator', 'Create a ready-to-install child theme ZIP for any theme.', 'wordpress child theme generator creator style.css functions.php zip', m0),
  tool('wordpress-custom-post-type-generator', 'WordPress Custom Post Type Generator', 'Generate post type and taxonomy code, with every label.', 'wordpress custom post type generator taxonomy register_post_type cpt labels', m1),
  tool('wordpress-theme-json-generator', 'WordPress theme.json Generator', 'Set colors, fonts and spacing for a block theme.', 'wordpress theme.json generator block theme colors typography spacing presets', m2),
  tool('wordpress-nginx-config-generator', 'WordPress Nginx Config Generator', 'Build an Nginx server block for WordPress with caching and SSL.', 'wordpress nginx config generator server block php-fpm fastcgi cache ssl security', m3),
  tool('wordpress-plugin-boilerplate-generator', 'WordPress Plugin Boilerplate Generator', 'Start a plugin with clean code and only the parts you need.', 'wordpress plugin boilerplate generator starter plugin template shortcode settings page rest api', m4),
  tool('wordpress-query-generator', 'WordPress WP_Query Generator', 'Build WP_Query code for any list of posts or products.', 'wordpress wp_query generator query builder meta_query tax_query loop', m5),
];
