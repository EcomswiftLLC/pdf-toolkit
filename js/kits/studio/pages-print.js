// Design Studio: print page presets (flyer + poster) and the layout kit the flyer and poster templates are built with.
// Pure ES module: no DOM, no network. Units: 100 design units (du) = 1 inch on print pages, 1 du = 1 px on screen pages.
//
//   FLYER_PAGES / POSTER_PAGES   SPEC section 4 `pages` arrays  [{id,label,w,h,unit,dpi,bleed,group}]
//   fitToPage(build, page, brand?)   re-flow a template to another page (see below)
//   defineTemplate(def, kind)    -> SPEC section 7 Template whose build(brand, page) lays itself out in RELATIVE terms
//   createBuilder(page, kind, def, brand)   the layout helpers the template bodies use (text stacks, splits, photo slots, QR ...)
import { PALETTES } from './data/palettes.js';
import { PAIRINGS } from './data/pairings.js';
import { PATTERNS, patternInner } from './data/patterns.js';

// ------------------------------------------------------------------ page presets
const pg = (id, label, w, h, unit, dpi, group, bleed) => ({ id, label, w, h, unit, dpi, bleed: bleed === undefined ? (unit === 'px' ? 0 : 12.5) : bleed, group });

export const FLYER_PAGES = [
  pg('letter', 'US Letter 8.5 x 11 in', 850, 1100, 'in', 300, 'Print (inches)'),
  pg('half-letter', 'Half Letter 5.5 x 8.5 in', 550, 850, 'in', 300, 'Print (inches)'),
  pg('a4', 'A4 210 x 297 mm', 827, 1169, 'mm', 300, 'Print (metric)'),
  pg('a5', 'A5 148 x 210 mm', 583, 827, 'mm', 300, 'Print (metric)'),
  pg('dl', 'DL 99 x 210 mm', 390, 827, 'mm', 300, 'Print (metric)'),
  pg('square-post', 'Square post 1080 x 1080 px', 1080, 1080, 'px', 96, 'Social and screen'),
  pg('story', 'Story 1080 x 1920 px', 1080, 1920, 'px', 96, 'Social and screen'),
  { id: 'custom', label: 'Custom size', w: 850, h: 1100, unit: 'in', dpi: 300, bleed: 12.5, group: 'Custom', custom: true },
];

export const POSTER_PAGES = [
  pg('11x17', '11 x 17 in', 1100, 1700, 'in', 300, 'Print (inches)'),
  pg('16x20', '16 x 20 in', 1600, 2000, 'in', 200, 'Print (inches)'),
  pg('18x24', '18 x 24 in', 1800, 2400, 'in', 200, 'Print (inches)'),
  pg('24x36', '24 x 36 in', 2400, 3600, 'in', 150, 'Print (inches)'),
  pg('a3', 'A3 297 x 420 mm', 1169, 1654, 'mm', 300, 'Print (metric)'),
  pg('a2', 'A2 420 x 594 mm', 1654, 2339, 'mm', 200, 'Print (metric)'),
  pg('a1', 'A1 594 x 841 mm', 2339, 3311, 'mm', 150, 'Print (metric)'),
  pg('50x70', '50 x 70 cm', 1969, 2756, 'mm', 150, 'Print (metric)'),
  pg('square-post', 'Square 1080 x 1080 px', 1080, 1080, 'px', 96, 'Social and screen'),
  pg('story', 'Story 1080 x 1920 px', 1080, 1920, 'px', 96, 'Social and screen'),
  { id: 'custom', label: 'Custom size', w: 1800, h: 2400, unit: 'in', dpi: 200, bleed: 12.5, group: 'Custom', custom: true },
];

export const POST_PAGES = [
  pg('portrait-post', 'Portrait post 1080 x 1350 px', 1080, 1350, 'px', 96, 'Instagram'),
  pg('square-post', 'Square post 1080 x 1080 px', 1080, 1080, 'px', 96, 'Instagram'),
  pg('fb-post', 'Facebook and link post 1200 x 630 px', 1200, 630, 'px', 96, 'Other networks'),
  pg('x-post', 'X post 1600 x 900 px', 1600, 900, 'px', 96, 'Other networks'),
  pg('pin', 'Pinterest pin 1000 x 1500 px', 1000, 1500, 'px', 96, 'Other networks'),
];
export const STORY_PAGES = [pg('story', 'Story, reel and TikTok 1080 x 1920 px', 1080, 1920, 'px', 96, 'Vertical')];
export const BANNER_PAGES = [
  pg('yt-banner', 'YouTube banner 2560 x 1440 px', 2560, 1440, 'px', 96, 'Channel and profile'),
  pg('fb-cover', 'Facebook cover 1702 x 630 px', 1702, 630, 'px', 96, 'Channel and profile'),
  pg('x-header', 'X header 1500 x 500 px', 1500, 500, 'px', 96, 'Channel and profile'),
  pg('li-cover', 'LinkedIn profile cover 1584 x 396 px', 1584, 396, 'px', 96, 'Channel and profile'),
  pg('twitch-banner', 'Twitch banner 1200 x 480 px', 1200, 480, 'px', 96, 'Channel and profile'),
  pg('web-banner', 'Website banner 1920 x 600 px', 1920, 600, 'px', 96, 'Website'),
];
export const MENU_PAGES = [
  pg('letter', 'US Letter 8.5 x 11 in', 850, 1100, 'in', 300, 'Print (inches)'),
  pg('legal', 'US Legal 8.5 x 14 in', 850, 1400, 'in', 300, 'Print (inches)'),
  pg('tabloid', 'Tabloid 11 x 17 in', 1100, 1700, 'in', 300, 'Print (inches)'),
  pg('half-letter', 'Half Letter 5.5 x 8.5 in', 550, 850, 'in', 300, 'Print (inches)'),
  pg('menu-slim', 'Slim menu 4.25 x 11 in', 425, 1100, 'in', 300, 'Print (inches)'),
  pg('a4', 'A4 210 x 297 mm', 827, 1169, 'mm', 300, 'Print (metric)'),
  pg('a5', 'A5 148 x 210 mm', 583, 827, 'mm', 300, 'Print (metric)'),
  pg('landscape-post', 'Menu screen 1920 x 1080 px', 1920, 1080, 'px', 96, 'Screen'),
];

export const pageById = (list, id) => list.find(p => p.id === id) || null;
// A page object from any {w,h} (used by the custom size row and by tests).
export const customPage = (w, h, unit = 'in', dpi = 300) => ({ id: 'custom', label: 'Custom size', w: Math.max(100, Math.round(w)), h: Math.max(100, Math.round(h)), unit, dpi, bleed: unit === 'px' ? 0 : 12.5, group: 'Custom', custom: true });

// ------------------------------------------------------------------ small maths and color helpers
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = v => Math.round(v * 10) / 10;
const hex = c => { let t = String(c || '#000000').trim(); if (t[0] !== '#') t = '#000000'; if (t.length === 4) t = '#' + [...t.slice(1)].map(x => x + x).join(''); return t.slice(0, 7); };
export const rgb = c => { const t = hex(c); return [parseInt(t.slice(1, 3), 16), parseInt(t.slice(3, 5), 16), parseInt(t.slice(5, 7), 16)]; };
const toHex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
export const alpha = (c, a) => hex(c) + Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');
const lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
// Best text color on a background: the better of light / dark.
export const onColor = (bg, light = '#ffffff', dark = '#111111') => contrast(bg, light) >= contrast(bg, dark) ? light : dark;

// ------------------------------------------------------------------ text measuring (estimate; the renderer lays out the real glyphs)
// Per-character advances (1/1000 em as base-36 pairs, kerning ignored) for every studio font at 400 and 700, measured with the engine's own outline layout.
const ADV_CHARS = " abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'&$%-:!?()/+@#";
const FONT_ADV = {
  'montserrat': ['7ageiufniugs9fj1is7h7mgm7hthishfiuiub5dkbaiof2ofeuf2e7jxkyjpmyilhllhml8edxjrgdqjmlnbjynbk3h3fym0jeuvi8hni3iea1fsfoidfqgxgdhqgx5w5w5milh3n1am5w78fr95959bfzspjc', '7vh5j6gfj8hjarjgj78d8ji78dt5j7i7j6j6bzerc3j3gmq1gjgmf3lal9k4myinhrlfmg94f1kkgsqjmgngkcngkfhqh6lwkqwbjuisinivawgeggj5gjhph8ichp7a7a6ek8hqodaq7a81gd9x9yawgnsrk0'],
  'poppins': ['7fisisgvish895ishs6u6web6usmhshsisisadeia4hsflmsdbfncniqh1lgjne9e0lmj86ueqgnc0nxjjlug3lwgwgbf1irisr4h9g8f1hg8wfzgdhhhghnf6hjhi5u5i4fkjhal3fb5x8aekcmcmd8izs5nc', '5wivivgtivh4a0iviq8786h687tfiqhpivivbwfibaiqheo2gchkdskhibl6k7f1f7l6kb87g2jdd9pikwluhclwi4h3gfjlkat8jvingki4agfvgtiti2hpevi0h37u7z65m6iao6g47waweyd9d9clhgu0p4'],
  'inter': ['7tfmh0fvh0g7aah1gf6q6qf96qocgfgoh0h0ageo93gffmmqf6fmfcj6i6kak2gpgekqkn7hfviofpp3kxl9hrl9hwhuhykoj6rdiyivhhhjbbgyh6hyghh8fqh7h880808chwhuracs8080e7a5a5a0iequhl', '6lg5higchigkb2hkhb7j7jg47jpdhbh1hihibbfka6hbgonmg4gqfxkriekkk2gvgbkukr7tg8jzfppwl6lfi0lli9i7ijkckrsukikbigiqbzhihyishai1g6i3i19a9a9fioi7s8d09a9efkahahasivs8i1'],
  'dm-sans': ['7ef4hefwhffs9gfifz6o6re067orfyghhehfaadyawfxenl7dsfgcqiggrjxj4fpevl2ix6idxg8enndj7lig4ligig4fli7ilqwgrg4f1j08og0gfgvgyhgeugwhg5i524fkeg4luf15m6yekadadawfarxmc', '6jgai7gvi7gqabgkh67m7mg27fq5h5gyi7i7bdesc1h4fpmsfvgsdmjphqkijng7fglmju7kf1i5fiomk9lsh2lshjgsglj1jmsaimhng1jka4g1gri2hahmexhlhn706u5hlpgsp2g0728leyb9b9bvg3t2nt'],
  'manrope': ['5kfgggfeghg99vgggi6i6zds6inkgigggggha1elb5gie4lceneoeqhmh1jwiofue0jlj16icwgie7ndj1k4gsk4hjh5gljigsq0gufgh2gyaufufdgeg2h9dyg5h9727e5yi4gdp2bo8b8qekbubuasg1p4pl', '5kg0h4g0h5gqaih4he7t81ey7tozheh6h4h5b3f2c1hefdmbfefkeuinhjkjjhg9ekkck27tdxhzeunrjykuhrkuiciagvk0htr4i8h0igiac6gkg6gxgahaeuh1ha8g8g79ilhgp1bo9ja1fdclclc1fwpepw'],
  'outfit': ['5sg6g6dlg6ewb3g3f8686edu66nrf8fqg6g7bnbva8ece7kue0eacfjchbj4kkgefqlhjm76driifcnbjqm2gumphiffhdizj4r9j7ihg7i89nf1eygmf1foelfafo827n6libgcicct7j79e18f8eauf2kuhs', '5agjgjdsgjf8c4g8fw797lf679o9fwg0gjgjcccqb3ezexlteweuddk9htj5kyh3geltka85esjlflnukimehgmri4g7hrjijtrujvj3gwiiaifofjgxfkfxenfmfx8c7v6yj7grj1cu827ydv8m8maofnl0ie'],
  'jost': ['8cddfudafueb7yfuel786yc86eloelf6fufu9jb76oelc8iwboc8csicfij1iwfadwljjv6t6ofpcimiljlyf8lyfkf8cxheicriffflf5gociftf6g7fog0elf6g08c8k7xirg4kv5u8c8cfh8m8mebh3legt', '8cezh5dqh5fx9kgyft7o7kg17imsfzgeh5h5bfco8ufzenl5eseheikfigjhkdgrfdmmlu8w96jfeoorm2mthbnzhzhdfljhkftlj2ich8iee5i8h9jehxilgrhfil8y908jkwhapj668y9khf9h9hgwiqleij'],
  'raleway': ['73f5h5f9hagb96h6g76269eq7kpjg7gjh5h59rdf9bgietmle0f2doisiij2jvgxgdjwki6wddhvg7odlgkvhakti5gvgykzivt2hki3hhh0bweheuf6f5grevghga59695hijh7jubq5870d87h7ggsbjn9iw', '6ofyhmfohxgnaahmgs7379fi8tpvgsguhmhmardqaoh6fanberfadpioiwj2jwgpfyk5kp7ydnilg8o1l7l0hbkzihh1h7kuist9hyichfh2dqfofifvfegvflgsgd696g6jjshmlubm6v8jdi8m8ljebpnhk1'],
  'work-sans': ['8ufqhffkhfg1axesh77e7efr8iqhh7gohfhfbcenbnh5egn8eteceuici5j2k1hqgyk4ke88fqi8gmnqkeksgyksihhtgsjoi0qpgpfwhihaaug7g7gzg6gwflh4h57e7e6ihbhanse6887kf29q9qc5gsqmhr', '77g3hffrhfg3bjfkh88383ha93q5h8gnhfhfbyetc5h7flp0gdfnecitj0ixjyhjh0k3km8uh6j9gqpaklkhikkhj5hxi5jqizrpifi9hmhwbzgkghhyg7h4gwhfh482826yhyhtq2eo8e8dgvavavd0gspvj4'],
  'space-grotesk': ['75fzhwgmhwggcahuh16t6vey6tnwh1h6hwhwahencsh0ezm9ghh0ehhiidhuiffnf0ici86sgigyf6o1igilgpilhjh1gciih7obhqgyg1htbmgrgshdgnh0fohbh0716z6zgsh1lgcn7171g4ajahaah8sihg', '72g2hqgahqg1c4hqh47e7gfo7enqh4h0hqhqb0ekcoh4f8lsggh4eehmighwiifeeuiei87cgyhef2oiimisgsishkgugcioh6oyhwhcg0i0ckgigwhogoh6fegoh68a8686gfgul2c08a8ag2b2auash8s6ho'],
  'sora': ['6cfzj5guj5h0ajirhs8k8tfx7yqwhsisj5j5beewbuhgfjnkfkf7dkl0iwm3lzgofkn3mc8qhsiuf4pknlo1hso1jgj5gilxjoszjci4i6knboh6h2huhbibfyhpib7a7a7aj4i4nme07a88fcagag9kgev6j8', '5ugijjgzjjhcamj2i49a9fhr8rrbi4ixjjjjbpfgc2hxglpmgpfudylqj8m8lpgifkn5m898hvkwfiqzoco0ijo0kaijh6lkkktrk2i9hzl7bwhkhkiohwj3gvijj37l7l7gkbi3ore57l8tfnaxaxbbgkvbk2'],
  'urbanist': ['6yg5gqe6gqfj9agcew5a65dn5aopewfkgpgp9yby9leceamletede3itfijpioewdclchg64b6etdyolholeekllfigyhiifhsngicgqhygk7df5dof6feezevenen505l3jjpgehtc85050dy8y8y9tg4o2l0', '6ygnh8e6h8fka5h1fi6q6sev6qopfifkh7h7apc39yeyg6npglfxe3k9gbjpiof9dgldi67kccgbekpzimlefelvgvhdhiiwkqpxk4ifhygt96fwe8g3fzf9faf5f96a7145jwgtkyc86a69feajajb9g4phlv'],
  'lexend': ['7shlhievhmgaaxi1gj7q7dfs6zplgjh3hjhib7dbaogtfxm8fmg5dgjgixivksh2gqlal5dahukcgno0m1lqhmlqjbhcg0kkjvroj1icibgvdwf8eph8fsfhf2g3fb6c7f5pkjhcnbay6c6ke7a6a6fhgfqtiu', '8wibiaf5i6gaaxilhn8v8she8gqqhnhtibiacndrb2hugtn6guh8fajajhjalghxh6lqlnffihkjgxoemfmkiemkjihmi7l9jsrljlj5izirflf8gfiegkg3fdgng1757z70lkhmqwcg758lewauaugjglqtke'],
  'plus-jakarta-sans': ['4qfwijgoijh3axiefx6d6df86dp8fxi7ijij9ee5asfxedm5djewchi4j9lpkmh0g5mtkg74ani6ern8kgoehvoehthye8jgi4rcglhbg8kcabgogxhih4glf3hggl7y7i6tkehyr2du7y7udv8787bxguptly', '4yg4iogwioh0bai4gh7070g170poghi4ioioaeeabhghfqojfigaddjsj7likkgjgamgkd7raxivf3otkloei0oeidhzf2jyjdscidicfvjob7glgzi6h3gqfjhkgqai9x8nm1hzt2goaiabg7ajaje2icprpf'],
  'figtree': ['6ve6gaf1gaf6a9gbfi6g7hdh64nnfig4gfg29ecyaifieglsd7emdnitgzk1j4ggf3l4kv7jebgyegnililkg3loheh2fcjnj9qoh2gshthtbhfjf4h9fzfqexh2fq5s6a5khwfnlubl718ae09s9sathbrhhh', '6metgkf6gjfeaxgpfu7a83ey6uo8fsg5gpggajcyb6fsfgn7ewg0d9juh0k5jggdfeknku81fciiexntlhlvgrlxhxgvg8jkk2rdivhzhki0bqg3fghlg5g4fgh0g46w756thzfemlbc8d8oe9amamc0hkrkhj'],
  'red-hat-display': ['5zecgee9gefoaegaf95k5kdq5knvf9gggege9mcea5f9e9jjdne6cvivi9k2k0h4gvlwjv6fgoh5gsnjk5mhhzmhhxgoh5jkivoihqhrgsie81gogoh7gogogogoh06y6y5bi5frkjcf6y5ie2atatcpgolkj8', '5pf3h6emh6g3bhh2g36e6ef56eorg3gxh6h6asd9bag3fjkuevfgdkjvixjzkchohhm0kb77hgioh8o7klmjinmjilhahtjyjvppiwj1h1iu96gogoi8gogogogohg6y6y6giqgelkcn6y6begb9b9drgolsk4'],
  'playfair-display': ['6ldufndig5e298eogc857ffa7yooglf8g5fncdcf9ug5dlleefe0d8hihbj4k3gxftjjl19f92i7gco7jmklg9kli0f0h9iyhip5hmgfgigoaadbcjdqbjedbaege5707959n9ejkmdv7e7acr8686acgboehp', '6ceegadsgme09sfdgw8r89g98np5h2fpgog9czcu9sgue4lvewefd6ijiojllkhmggkfm8aga4jugzprk2m1htm1j8g8ikj5ikqwj7hbgqhxanejdkeocrflcnflfd7i7j5toyfyk8dd8280e48u8ua8fyokh8'],
  'cormorant-garamond': ['6ibne6bfe8bc8hcddv7l75dn76l7eddbe7dka49e9edpc2inc7c3b9jifij2j7exe5jtl3988yi2etn7k7laf3laipdnhmjeiipvi4gxgjd998b6atcjbdcxbxdlcx5h663wjdbffy8z5h6v958l8l9hb2jzem', '6ibpecbte6bm8hcje57b7bdn7gllemdle9dyaj9d9ce1c8j1c8bvb9jwgjixjlfceikbl89i9fi7f5ntkflafdlajeebhvjjicpbhzh7gtd998b6aycobdcxbxdlcx5r6646jwbqfy8z5r7b9f8l8l9rb2k9em'],
  'cormorant': ['6ibne6bfe8bc8hc1dv7l75dn76l7eddbe7dka49e9edpc2inc7c3b9jifiilj7exe5jul3988yi2etn7k7laf3laipdnhmjeiipvi4gxgjd998b6atcjbdcxbxdlcx5h663wjdbffy8z5h6v958l8l9hb2jzem', '6ibpecbte6bm8hcje57b7bdn7gllemdle9dyaj9d9ce1c8j1c8bvb9jwgjiljlfceijzl89i9fi7f5ntkflafdlajeebhvjjicpbhzh7gtd998b6aycobdcxbxdlcx5r6646jwbqfy8z5r7b9f8l8l9rb2k9em'],
  'bodoni-moda': ['6yejgxe6gxekb2gkgk8f8hgs99nxgkflgxgxcac79cgmf2l6g1f7czlgi8jwk6h7gnkjl6arcijlgso9likuhrkuk2g0iqk6lirxlbkeg1h8c3faehgjdwfke1fafk5k5z5kmcffrsa05i8ufaa2a2eoeqs2hq', '6yg4hqeohqetbghshg939bi0a4othgfrhqhqdrcka9hhfumzg9gpdim9jqk5lehwh7ldmebzf5lohkpflrljj3ljl0gtjfkkm9v4mgktheicdrgofvhsevgyf0gogy787p78nxgjsc9z77ajg9aeageoeqs2hq'],
  'lora': ['7becg6esgmf29efdgn7t79ex7kougvg9glg0c1cvargle1m9eqeoe7hehajfkphaf8l5lo9badizg2pil6m2gum4hgfrhskwi5rni1hmgyh9a4exfhf2f5g2ctfmg26u715sjbepo6dl6y7ed68h8hj6eqm4n2', '7bekfxeegkeya9fhh9938egi8opkhqfqgpfxdcdhbhh6eymjf8fbeaikidj4l3hcfvkymfarcjjsgsr0lhldhrlej2gmi2l4jos8jfijgshobaetfkf7f0fzd1fwg06h6y58imgcp4d36y76dz8888jfeqm1o7'],
  'libre-baskerville': ['7ofei6ewirfxbggnj49h8gh491ttj5i6ivi5d9cmaiimgynogxhrfhlglbmaokk6imo6ppbjaylnk7uap2qaj3qclwhxmbnxlswomqkdlejuceh4h4g9fshvdyguhv7d7l5zoehaincv7x8kb39898csfaslii', '7efyiqfojag9cbgyjua197ig9vuqk7icjdiqducyamjphcori0hyfsmhm5mvpjl8j5ocq9bxbbmukzvtq4q7jxqdmnifmzogmdy3nkl4m5kzc4i3hpiggjiqechniq787a5xorhwjscp7w8nb79j9jd9fkthji'],
  'dm-serif-display': ['62eeg5dqfye39jerg47s7tg67yo7g2f5g2fpc9c4a1freqlpfsewcxi2gmgri0ffeyi8j78dbvi6f0lzi5imfpimhgehhfi1hkplh2gefkdy9qeseseyeseqdldyes8c8c67k1eso7988c99e2a8a89if1odfh', '62eeg5dqfye39jerg47s7tg67yo7g2f5g2fpc9c4a1freqlpfsewcxi2gmgri0ffeyi8j78dbvi6f0lzi5imfpimhgehhfi1hkplh2gefkdy9qeseseyeseqdldyes8c8c67k1eso7988c99e2a8a89if1odfh'],
  'fraunces': ['69f2gge4gteha6fih58d8dgj8gpwh5g7gvggckcya4gvfamieqfed7jsiujclphygjl1n0ald2l3h3ozllm2ihm2jugeirknjhsok3iyhoi1cggiezgjfpgge2g5gk6r714dqogfkibk6w8ldr9m9mdofgoli1', '5vg4hhezhsf6bsglie9a9ahq9braidgxhwhie2e6bii2fvnxfzgce6l5kljsmpishkljocc2ffn0i1qjlgm8kcm9lzhgk1l2kiu9knjgi4jidlhugfifgyhyfai6hz8a8m5jrnh5mxb88c98ftamamdyfqqhip'],
  'marcellus': ['8cedg8e1gsf28wg8fs6p6ldi6pokfsgpg8g8aw9uaofsd8kvejdxcyiuflitjudmcykmk77d6xhycssakjmee8megfcngljqias6jeh9hume87ese0fxcyfidleyfe5p5p4yldcno5be6j6tb38d8dc4i2rbeq', '8cedg8e1gsf28wg8fs6p6ldi6pokfsgpg8g8aw9uaofsd8kvejdxcyiuflitjudmcykmk77d6xhycssakjmee8megfcngljqias6jeh9hume87ese0fxcyfidleyfe5p5p4yldcno5be6j6tb38d8dc4i2rbeq'],
  'cinzel': ['6yiffujll4f6ejkmkq9c8lhcewoelnlifdllhfcug2jgifozhehsgwjsgal4mfg1f1m6ml9e90i9fmpvndnag1n9itd7h6ltkkraieidi3gk9kfddzg7dufkdyfcfk4z554qhyd1j0ak4z6ebh9e9ebaddr5ew', '6yhwgsizksfoevkakv9s9hipf9nzlnllgalbiaebgnjlhpo6i2hogvjxiqlon0hkgkn8nyarapl1h5qho1ofi8ojkrg2ijmtk8qzk9jiidi5axh5fnh7fehif5grhi666f5kmffikkak667hcubrbrbuddrifz'],
  'italiana': ['8vefegddgmdv73e7fg6r6fc56hm8emfkeqeh9zbq9aemd2lye4did0hafuh5haeldzi1gf8u85gpdcm2ghk0fwk0gpebdmhhgenifbetf5hyb3c7afcc9odwbif0dw322k2sp0g7i5b46y7ubz8c8cdni6tqgo', '8vefegddgmdv73e7fg6r6fc56hm8emfkeqeh9zbq9aemd2lye4did0hafuh5haeldzi1gf8u85gpdcm2ghk0fwk0gpebdmhhgenifbetf5hyb3c7afcc9odwbif0dw322k2sp0g7i5b46y7ubz8c8cdni6tqgo'],
  'tenor-sans': ['9qf0gsf4gsfya3gqft8k83ew7xnvg5h6gsgsamdcafg5e6kqere0dmkcidl3l9gqgqmpndbfeik4gqsinmo1h1oujyhdijk0jdtcjzhriigl8vf4fyf7fog9erg9g97g724gjmhdkma76c9oef8c8cecooslo2', '9qf0gsf4gsfya3gqft8k83ew7xnvg5h6gsgsamdcafg5e6kqere0dmkcidl3l9gqgqmpndbfeik4gqsinmo1h1oujyhdijk0jdtcjzhriigl8vf4fyf7fog9erg9g97g724gjmhdkma76c9oef8c8cecooslo2'],
  'forum': ['78cpeac4e9dh7sdres6z5tcs6flhesejebea9dbf7xekcyiqcyd6bxgedlhbh4dhcsi9ha6r7ifqcxllhgl5cklff0dmd0g8gdmeeaepd2et91bxbtboc7dnc9dzdn5l3d47lcdmlc8a5l6zbd646499czojdz', '78cpeac4e9dh7sdres6z5tcs6flhesejebea9dbf7xekcyiqcyd6bxgedlhbh4dhcsi9ha6r7ifqcxllhgl5cklff0dmd0g8gdmeeaepd2et91bxbtboc7dnc9dzdn5l3d47lcdmlc8a5l6zbd646499czojdz'],
  'prata': ['6nfrhtf7hufl9gevhh817qfp7yqahngshuhucad89nhkeqmug1evedjzkpkpnqk1iomlo1aecgkiirs4mmnyj0nyk7iijgmhixu1l4i9j1jc9lh1h8g9gui1dwi0i1636g4mmti5n19p6x7aem9m9mc8epong9', '6nfrhtf7hufl9gevhh817qfp7yqahngshuhucad89nhkeqmug1evedjzkpkpnqk1iomlo1aecgkiirs4mmnyj0nyk7iijgmhixu1l4i9j1jc9lh1h8g9gui1dwi0i1636g4mmti5n19p6x7aem9m9mc8epong9'],
  'gilda-display': ['6yeofgcifmdq9wduhd8t7vei8cp2hiesfkf5bfbf8vh7dwm8dudwcoi7h6jsl8h4ezm3ngaacwikfer2mzlggllgi2elgum0llubnck1ipfafafafafafafafafafa4t523vlufarpaj4t6sa3767695fam1k4', '6yeofgcifmdq9wduhd8t7vei8cp2hiesfkf5bfbf8vh7dwm8dudwcoi7h6jsl8h4ezm3ngaacwikfer2mzlggllgi2elgum0llubnck1ipfafafafafafafafafafa4t523vlufarpaj4t6sa3767695fam1k4'],
  'bebas-neue': ['4bb5b8anbaa39kavbo5c7dbi9keybvb4aqb4b7aca4b6amfhbaaya2b5b8anbaa39kavbo5c7dbi9keybvb4aqb4b7aca4b6amfhbaaya2b4b4b4b4b4b4b4b4b4b4585858blb4gd7i585ua37o7oatb4jcbg', '4bb5b8anbaa39kavbo5c7dbi9keybvb4aqb4b7aca4b6amfhbaaya2b5b8anbaa39kavbo5c7dbi9keybvb4aqb4b7aca4b6amfhbaaya2b4b4b4b4b4b4b4b4b4b4585858blb4gd7i585ua37o7oatb4jcbg'],
  'anton': ['6idfdxdndudk7se0e16r7bdn6wl2dvdtdxdu9nd78hdvctjccrctaqdhdbd6dpbgb3dhdv6bcyd4b1kqdudid4dqd9ctb0d6d1jsdgcebedq97dqdqdqdqdqdqdqdq6d6k5yegcutd8n6q6ddo8383b99vo0f6', '6idfdxdndudk7se0e16r7bdn6wl2dvdtdxdu9nd78hdvctjccrctaqdhdbd6dpbgb3dhdv6bcyd4b1kqdudid4dqd9ctb0d6d1jsdgcebedq97dqdqdqdqdqdqdqdq6d6k5yegcutd8n6q6ddo8383b99vo0f6'],
  'oswald': ['6dbdcfbfcabp7zc9cd6d6ebx6diwc7btcecb8xae8kc8apgcataw9ndoekebenbbavevfl6w8ddrb1iceoezdcf1efd5bhf3e1k9deddbledaidad9dfd8dzaqdvdy58573jgudnor8f5h5sdf8a78a9bjp4di', '74cse2d0dzd28wdye57d7he67mkxe3dfe1e0anbs9re0bpglcacgawfbgcfngacfc2g6gy8d9pfrcbjkflgafvgagoeacdgcemjdebdpc1faapeaeaeke5eyc7ehey6s6m4qfudhry907q75df9e94bqchqeeu'],
  'abril-fatface': ['50f9gcdfgcecaneih48t8nh88sooh4f3gcgcdrc2aygtesn6gjesegjaibj6kzhcggk3kt9vedkegkncimkshmksjwgoizizj1s7jrhth0igbtfcfxgrf0h4e6gzh47d7a56mufplc9s7dahg49r9r9reqofgw', '50f9gcdfgcecaneih48t8nh88sooh4f3gcgcdrc2aygtesn6gjesegjaibj6kzhcggk3kt9vedkegkncimkshmksjwgoizizj1s7jrhth0igbtfcfxgrf0h4e6gzh47d7a56mufplc9s7dahg49r9r9reqofgw'],
  'archivo-black': ['99ijijijijijatijij9999ij99rsijijijijccgzccijgzq8ijgzfglmlmlmlmk2ijn5n5atijn5ijq8n5n5k2n5lmk2k2n5lmrslmlmk2ijijijijijijijijijij99997qopijrs999999gzatat7qickkic', '99ijijijijijatijij9999ij99rsijijijijccgzccijgzq8ijgzfglmlmlmlmk2ijn5n5atijn5ijq8n5n5k2n5lmk2k2n5lmrslmlmk2ijijijijijijijijijij99997qopijrs999999gzatat7qickkic'],
  'league-spartan': ['6yesekbjekd993eved6e6nbz60l2e6dyewew9qb797e8dsife1cubpgsethkfuemcnjzh96iate3crkiiuk3efjoffeodrhahdmwh9fdgdg58if5eedpepfbegf8fa8m7p6aimeokkao7b8mcv8h8hd9exlchm', '7dfpfjbufjdu9tfqfe7a7he96ymjf9edfqfqb1bya4f8f7kaf4ebciisfjhxgpevdckfhr7jbfg3dmmuk3kmfdkaggfke6hpirpfjmgphigh94fueyemf0fnf5flfn8g826qjdfkm7ai7w8gdf9393dserl6ih'],
  'unbounded': ['7dlvlsk4lwjqeylnkg7g7gj17gw3knl8lulue2j7ffkcjuujhyjvi2oznjpcowlakkqapa8clnn4kiwpq1qclnqcmjmblsnyolzzm1o7ljotd3lxmcmbljmxjknqmx76796doel9xn9r867si59797bph8s8mz', '70mymml6n0kegdmlln8t8tkn8txklxm0mnmnfdksgrllldvojzlljaqlojpypqm2lfqsq29nmeo6l8ycr0qtmmqtnmnfmqoepzzzo6pnmgppegn7nbnxmfntkxosnt8c8e7nq4mkzyab948zjlauaucrh8t2nt'],
  'syne': ['5uftg8f6g8ev9neyfq6868ee6eoqfefmftg896c99ufedqlfe6e1duh8h4j6j4gpfpk1k07sexhjfuogk0kkgukkhuf1fajbgossh4gei2gc8yclcnexeudzcjdmdp6i5i4yg9cklpci7m7cem8h8hblcsogj6', '6pk3koj2kpiuceinji7g7gi17jvbj9jkk4kpb5foc2j9hfrgi9hrhalxloolofldklpeov90izmmj3ujp1polspomyjak2ohljzzlokkmtkiauhchtjrj1j5hvirjd7j6f6elnfjqcdq8b8hhe9c9cddfkttp9'],
  'righteous': ['7sgwgleigvelb0gwfm6k6mez6kl6fmg3gxgwbiekc6fmesl1epfndeiqiihsi6g2fmihj67iblhdfnmsj6lmhulmi4gzg2iqgqmsgxh8gbhu8ufvgbhjgah3ech6h47b7c6ndicqj1ep7p7ngr9r9rdmdihifl', '7sgwgleigvelb0gwfm6k6mez6kl6fmg3gxgwbiekc6fmesl1epfndeiqiihsi6g2fmihj67iblhdfnmsj6lmhulmi4gzg2iqgqmsgxh8gbhu8ufvgbhjgah3ech6h47b7c6ndicqj1ep7p7ngr9r9rdmdihifl'],
  'monoton': ['30n4k1khn5ijhdmzn39eaymag7wglvn5lqlwn4izgcm4nrvelykdjvq1nynoomjnizp8p19fc3mogtploepynnq2ngiygfp5q5waoclxnqnfbug7h0haj8lqhkmhlq737176smj2zzd67b9cjabfbdcggptws7', '30n4k1khn5ijhdmzn39eaymag7wglvn5lqlwn4izgcm4nrvelykdjvq1nynoomjnizp8p19fc3mogtploepynnq2ngiygfp5q5waoclxnqnfbug7h0haj8lqhkmhlq737176smj2zzd67b9cjabfbdcggptws7'],
  'alfa-slab-one': ['8ch3iefmiagiaoi6jc9m8piu9qsyjchkiai4enefcjj2i3qkhohkfsmeljk2mcjthklqncboiin7i5vrq6m0kimim8iqlolpluxjm8lkj5kceii1hbjai3j9i0jgj96s6t5dn0j0olat6s9fhiaeaebrg0vwkc', '8ch3iefmiagiaoi6jc9m8piu9qsyjchkiai4enefcjj2i3qkhohkfsmeljk2mcjthklqncboiin7i5vrq6m0kimim8iqlolpluxjm8lkj5kceii1hbjai3j9i0jgj96s6t5dn0j0olat6s9fhiaeaebrg0vwkc'],
  'bungee': ['5zkak5hgkqi6h6jol3gtj4kqjbnlkxkhiykhkni2i8kqkan3khjlickak5hgkqi6h6jol3gtj4kqjbnlkxkhiykhkni2i8kqkan3khjlick7gphrhpjphzj9hfjrj9aoao9wlai2snboaobsi8bxbx9nkeo3ku', '5zkak5hgkqi6h6jol3gtj4kqjbnlkxkhiykhkni2i8kqkan3khjlickak5hgkqi6h6jol3gtj4kqjbnlkxkhiykhkni2i8kqkan3khjlick7gphrhpjphzj9hfjrj9aoao9wlai2snboaobsi8bxbx9nkeo3ku'],
  'big-shoulders-display': ['5r9oa59ga59j6oa4aa4w4x8w4wfpaa9va5a56v8y6ma88jeg868z7s9f9n9qa08e879pa64s959m82eob7a09ca09p9i7t9s9kes96928bad5k9zaaaqaha798a6a65p5q49d19idt8u5p5p906h6h93c8dmfl', '5ybgbzb4bzb580c1c55o5pas5oijc5bmbzbz8bak86c2aghw9wap9hbcbebobw9v9qbpbu5lavbp9mhod5bwb7bwbhbc9qbobniib4b09yc86lbsc5cgcec1bcc1c06c6c4yf4bcgdam6c6cb67b7ba8dkgvi1'],
  'pacifico': ['7dd2d5a8ebaxabdbdy6u72el92kodscjdddwcnbvaxcuchjgepdbcdlumzj2n8j2jsmjo9drknq1ipy8okmomdmoogj9jdoql7xtjsnnk1f3agfkegg1eef1dte8f1757582nnekowb7759gd8h1h1e5jgs7jg', '7dd2d5a8ebaxabdbdy6u72el92kodscjdddwcnbvaxcuchjgepdbcdlumzj2n8j2jsmjo9drknq1ipy8okmomdmoogj9jdoql7xtjsnnk1f3agfkegg1eef1dte8f1757582nnekowb7759gd8h1h1e5jgs7jg'],
  'dancing-script': ['78c4ay8zd5998oatd86p62ce6khycya5avb59o9l7xc6bbh5bmat8tgggweui5dudefeh5crbfgeful7hshbenj9g1ewdmjmhkp6ieiihjhia5fje6dadfflb7enfq5y5g3hh4erjedg6078c5767g96bcg7ik', '78ccbd99dn9h96b7dq6s6bcu6ticd5acbhbla39r80c9behjbyb497hji2fuj3eteig9ifdzc8hpgymeiqi7fjk8h4frf0kuilqhjmjmiwicawgnf2e4e9ggc7flgm6q604cirfpkke36z87cu878r9vc9h1k0'],
  'great-vibes': ['4r9y937bac745eb09c4w4ya05xe59e9e9c9n777f5l9w8ldr9aal9jjwt3jut6mrt9jizzphr0xfjwzzt0kappl0skpqpxqbr8zzlzqrixcq8fawarbaacaz9naob65p5z2ygyckhcb8878ob9ese8dx9jskm9', '4r9y937bac745eb09c4w4ya05xe59e9e9c9n777f5l9w8ldr9aal9jjwt3jut6mrt9jizzphr0xfjwzzt0kappl0skpqpxqbr8zzlzqrixcq8fawarbaacaz9naob65p5z2ygyckhcb8878ob9ese8dx9jskm9'],
  'allura': ['63clam8oae8v7xbjcn6a5z9k6ig7b89na9cp8q886acc8qf9bdbjbpnji5euo4jwepm6kubyfxfibguflsjleyileygf9cemh1r3ivemejf98og7f0d1f6ecbkdmdt514y41jdc4cvag4h4jd4akedcyh2lblh', '63clam8oae8v7xbjcn6a5z9k6ig7b89na9cp8q886acc8qf9bdbjbpnji5euo4jwepm6kubyfxfibguflsjleyileygf9cemh1r3ivemejf98og7f0d1f6ecbkdmdt514y41jdc4cvag4h4jd4akedcyh2lblh'],
  'sacramento': ['649kai7ya573668gaf5u4m9p6thrcd8s9t8g8f726h9q97cva88j9ztdw0nlsen1u2o3wwhnfpw2p1zzvclhpynqs4mtodrlsrzzras6pbld96m0gnm9hzk2hyi9k250503ef3dtg4a66d79lj9k9kdka6iv9f', '649kai7ya573668gaf5u4m9p6thrcd8s9t8g8f726h9q97cva88j9ztdw0nlsen1u2o3wwhnfpw2p1zzvclhpynqs4mtodrlsrzzras6pbld96m0gnm9hzk2hyi9k250503ef3dtg4a66d79lj9k9kdka6iv9f'],
  'parisienne': ['85ca9r9ecl9w79cjbn527gbp7mi7dxa5b1ce827l7fc29qdqd5c1abvms2hvr5i5m0jptxkkhaw5n6xksdlcockltenrl7w7u2zzyvrgklj4b0k4h4i8i7j7eik0j34r4r6snabgjyav5zacff9j9jbsavmpdw', '85ca9r9ecl9w79cjbn527gbp7mi7dxa5b1ce827l7fc29qdqd5c1abvms2hvr5i5m0jptxkkhaw5n6xksdlcockltenrl7w7u2zzyvrgklj4b0k4h4i8i7j7eik0j34r4r6snabgjyav5zacff9j9jbsavmpdw'],
  'satisfy': ['7sc4bja3dfac91cscy7m7gc863jycuaycjcvba9s8ed1bwhyb3bacgfdgvf9hlejgah0i1exdxdtdokdf1frfdg7fld7bsfye0mpg3escndl7kcgcvckccdabacccv5y5k35ct85fy9u6b6xbh6i5o7b9ri0bm', '7sc4bja3dfac91cscy7m7gc863jycuaycjcvba9s8ed1bwhyb3bacgfdgvf9hlejgah0i1exdxdtdokdf1frfdg7fld7bsfye0mpg3escndl7kcgcvckccdabacccv5y5k35ct85fy9u6b6xbh6i5o7b9ri0bm'],
  'caveat': ['6qc5c39vax91839vcw575oa54pfkci9taiaha09h97aa97ed9j9h8rdyegd4g2epcmdjfnb48idubuk0gndscwdyexdicqdedmk0eke0eicicicicicicicicicici5i5i39focigo925i5uae969696cehvfj', '6qcecca4b69a8ca4d55g5xae4yftcra2aiaha09q97aa97ed9j9h8re7ejd9gbeucydqfybd8re4buk9h7e1d0dof4drcqdedmk0eke0eicicicicicic2d3cecic65i5i39focigo925i5uae969696cehvfj'],
  'permanent-marker': ['aag5fxeadtehcni4g68weuhyetmmfohhekhdf1cwdbg9dhmxe3b4f8jij3gzgdhffzlxjbecillkhlr2j1kohskohyg0gvjbg8rmhbdpigj38yi2fmg6g4dxg0exep6d5o7egodphwgx6p79fha1a1b5g3kcjj', 'aag5fxeadtehcni4g68weuhyetmmfohhekhdf1cwdbg9dhmxe3b4f8jij3gzgdhffzlxjbecillkhlr2j1kohskohyg0gvjbg8rmhbdpigj38yi2fmg6g4dxg0exep6d5o7egodphwgx6p79fha1a1b5g3kcjj'],
  'kaushan-script': ['6rd2d4boc1b89icied6k6kec6kl9f0c9duckb79m9sdqcghnbudld4hujzgslmgxfbi2ir8re8i5dwq6izk3hujzj7jigcjdh5qhhph1jehyc6fofffueyfpfhftfe6p6o57ijikh7em7x8cdc8v8yf5fhi7is', '6rd2d4boc1b89icied6k6kec6kl9f0c9duckb79m9sdqcghnbudld4hujzgslmgxfbi2ir8re8i5dwq6izk3hujzj7jigcjdh5qhhph1jehyc6fofffueyfpfhftfe6p6o57ijikh7em7x8cdc8v8yf5fhi7is'],
  'yellowtail': ['5sbbada5bg8ta0bmax5n65a876gwava6avbd9pa85zb0a4feabau9zgbj0fsltgqg5hkku7shujxk1lghzhqk2iwkdikfrkkikowgdihh3bv6cagbfc7asbf9ib4b36g6m5bcjc2ij8t9e93ewa6a6aibjjyf3', '5sbbada5bg8ta0bmax5n65a876gwava6avbd9pa85zb0a4feabau9zgbj0fsltgqg5hkku7shujxk1lghzhqk2iwkdikfrkkikowgdihh3bv6cagbfc7asbf9ib4b36g6m5bcjc2ij8t9e93ewa6a6aibjjyf3'],
  'alex-brush': ['5ibga57vcz756qaaag6a5lay6rhjb77tah98ay9z89bt8dchbvaaaqscmrk6plj7hkn0qfg0muq0iavkpplstdm5kwksidm9j6vjhsoikjg09pi0jyfsieh0dqgwc86a5e3mkxexjh896a77b5afi3gsbanelz', '5ibga57vcz756qaaag6a5lay6rhjb77tah98ay9z89bt8dchbvaaaqscmrk6plj7hkn0qfg0muq0iavkpplstdm5kwksidm9j6vjhsoikjg09pi0jyfsieh0dqgwc86a5e3mkxexjh896a77b5afi3gsbanelz'],
  'bangers': ['5fc1bwbic99h9hdvc95m7rcu8eh7ckdpajelccbya2bnajgpbfaobzc1bwbic99h9hdvca5k7rcu8eh7cldpajelccbya2bnajgpbfaobzd68wczcqcrcida9feedl5t5h5mevcam7a05f7bc69a97fb96rfhe', '5fc1bwbic99h9hdvc95m7rcu8eh7ckdpajelccbya2bnajgpbfaobzc1bwbic99h9hdvca5k7rcu8eh7cldpajelccbya2bnajgpbfaobzd68wczcqcrcida9feedl5t5h5mevcam7a05f7bc69a97fb96rfhe'],
  'luckiest-guy': ['5fhegie9g7g1dkhfhe86e6grcjoyi4hqglj7guesf5gzh2pagjgtdshegiebg7dbdjhehe89e6h2cklzjkhqgkj7guerf3hbh1p8gcgvdjhlase5eoezerfxe2fvff66676ghic5k5am6w7rfeatame1coihgu', '5fhegie9g7g1dkhfhe86e6grcjoyi4hqglj7guesf5gzh2pagjgtdshegiebg7dbdjhehe89e6h2cklzjkhqgkj7guerf3hbh1p8gcgvdjhlase5eoezerfxe2fvff66676ghic5k5am6w7rfeatame1coihgu'],
  'fredoka': ['6nfyg6e4gaf0aifpev686odl7tmyfhfkfyfsbacragf3exl7dqemerjkhqijj8hbhjjoj361f5gffimxjokcgpmjhcfeigjtk4qtjahqfzgbawgmgbf4ecewfefjew5v6951jtczmvbu6i6fdnahahedexn1m4', '6jfhfedzfeevbnf6fn6z6ie88nlzfqfif1f3c0cpbxfsg1kheyg0f5jrgxhji7grh1jzi26nerglftmhimk1gjlqgsf2hsirk8qbj5hqgmfpajfqfpfbdpeheif1eh64675djccalnb7656wd89x9xdldmngjd'],
  'baloo-2': ['5kdvf9daf7efb3exfb6p6rdj6umofafdf6f6amcfacfadrk9dedld1gggngci4eredhri67aapfqdxloicj5frj6gdejeji1g7mbgffafhg79xe4e2f8eyfacqftfc3x413vhpeilgat596ycr72728hf8rsij', '5ketg4dig1f2brfig17k7oez7nncfzg2g0g1b8ddavfyetlke9ewdah7h2fziff4eoiaik87bagre6m1iqjgg2jhgsf4f8ichanlgnfsfjgoaoefebgdemfgd8fmfh5z635kigffm1a26p7ydl85859af6t8jj'],
  'chewy': ['6jd6ehbldhcgade8e96m7cd075i9czcfe3dxbq91afdjdik3c9eecqfhd8d3f7d2b7ehet9sbueldmkphleld9ese79uacgcdhhsdbc3bxh57ie3djereaeoeiggeg51504cjbd7mech5b6qdk7e7hamd2jnee', '6jd6ehbldhcgade8e96m7cd075i9czcfe3dxbq91afdjdik3c9eecqfhd8d3f7d2b7ehet9sbueldmkphleld9ese79uacgcdhhsdbc3bxh57ie3djereaeoeiggeg51504cjbd7mech5b6qdk7e7hamd2jnee'],
  'lilita-one': ['58edegbsfpdiafecdx7l7jer7klwfbe9ffe7b0cia8f4ehkwfhexcmi7giflh4dpd4h9hwbxcuh8c3p7i0jcfujmgeerdyhgidqhizh3fnhrbaeleogmekfzdwfufp6d8h8dijerm6el7p7zg8bybqfxgqo3n5', '58edegbsfpdiafecdx7l7jer7klwfbe9ffe7b0cia8f4ehkwfhexcmi7giflh4dpd4h9hwbxcuh8c3p7i0jcfujmgeerdyhgidqhizh3fnhrbaeleogmekfzdwfufp6d8h8dijerm6el7p7zg8bybqfxgqo3n5'],
  'titan-one': ['69igikfaighsfjibih9qb4ho9gr9ipj1ififgagzdeiuivrbividg0kijli8kbgygaiqk79zbejpf4ogkel0jnkqjwi6i3k6k7s8k1jehfk6clh2gxh6gzieezibie858579lkigr3fd8598gncicibmfdlumm', '69igikfaighsfjibih9qb4ho9gr9ipj1ififgagzdeiuivrbividg0kijli8kbgygaiqk79zbejpf4ogkel0jnkqjwi6i3k6k7s8k1jehfk6clh2gxh6gzieezibie858579lkigr3fd8598gncicibmfdlumm'],
  'passion-one': ['5uc4cy9ld9ca85cicz6g6wca6hjmczcqcycy8p9i8tczc9g2c1cdaxdudrbeemb8apeff37q80dha2izf1eycweydqbvbef3e1ixdkcwckd58wbhbwdobhcrbocwcr888g6lgxcrmjb7888aar9696a1deomds', '5adveib1f3dx98e9ez7s7xea7ym3ese6eiemaib7a6ezdsikdsdzcefnfncxgnctc8ggh18f92fcbhkygvgxelh1fndfd8h1fykyfxewenez91d1d1f8d4e8cxefe5838i70jaenptb78396azasasbld8qlfe'],
  'londrina-solid': ['5kd8cwcacvccajczcg5r5oc35qj0cicgcwcva8ciarcibxizbhchcoc2d9dkdedddqdddv78cvcrctdxdudfdtdreedhcbe1c8cxc4c3d6e9a6dudod1dzdzd8dme9595855fpcdgseh5p61cj8q8pbgcdfoil', '5kd8cwcacvccajczcg5r5oc35qj0cicgcwcva8ciarcibxizbhchcoc2d9dkdedddqdddv78cvcrctdxdudfdtdreedhcbe1c8cxc4c3d6e9a6dudod1dzdzd8dme9595855fpcdgseh5p61cj8q8pbgcdfoil'],
  'space-mono': ['h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0', 'h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0h0'],
  'jetbrains-mono': ['gogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogo', 'gogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogo'],
  'dm-mono': ['gogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogo', 'gogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogogo']
};
const ADV_CACHE = {};
function advRow(font) {
  if (ADV_CACHE[font]) return ADV_CACHE[font];
  const src = FONT_ADV[font] || FONT_ADV.inter, rows = src.map(str => { const m = {}; let tot = 0, n = 0; for (let i = 0; i < ADV_CHARS.length; i++) { const v = parseInt(str.substr(i * 2, 2), 36) / 1000; m[ADV_CHARS[i]] = v; if (i >= 1 && i <= 26) { tot += v; n++; } } m.avg = tot / n; return m; });
  return (ADV_CACHE[font] = rows);
}
const SAFE = 1.025; // a little wide so wrapped blocks never grow into the next block
function charW(font, weight, c) {
  const [r4, r7] = advRow(font), t = clamp((weight - 400) / 300, 0, 1);
  const a = r4[c] === undefined ? r4.avg * (c >= 'A' && c <= 'Z' ? 1.25 : 1) : r4[c], b = r7[c] === undefined ? r7.avg * (c >= 'A' && c <= 'Z' ? 1.25 : 1) : r7[c];
  return a + (b - a) * t;
}
// Greedy word wrap with exact per-character advances. Returns { lines, h, w (widest line), maxWord }.
export function measure(text, size, o = {}) {
  const font = o.font || 'inter', weight = o.weight || 400, ls = o.ls || 0, lh = o.lh || 1.15, boxW = (o.w || 1e9) * .985;
  const wordW = word => { let t = 0; for (const ch of word) t += (charW(font, weight, o.upper ? ch.toUpperCase() : ch) + ls / 1000) * size; return t * SAFE; };
  const space = (charW(font, weight, ' ') + ls / 1000) * size * SAFE;
  let lines = 0, widest = 0, maxWord = 0;
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { lines++; continue; }
    let cur = 0, any = false;
    for (const wd of words) {
      const wl = wordW(wd); if (wl > maxWord) maxWord = wl;
      if (any && cur + space + wl > boxW) { lines++; widest = Math.max(widest, cur); cur = wl; } else { cur = any ? cur + space + wl : wl; }
      any = true;
      while (cur > boxW * 1.001 && wl > boxW) { lines++; widest = Math.max(widest, boxW); cur -= boxW; }
    }
    lines++; widest = Math.max(widest, cur);
  }
  return { lines, h: lines * size * lh, w: widest, maxWord };
}
// Largest size (<= size) for which the text fits the box width in at most maxLines lines and maxH height.
export function fitSize(text, size, o = {}) {
  let s = size, m = measure(text, s, o);
  const min = o.min || size * .35;
  while (s > min && ((o.maxLines && m.lines > o.maxLines) || (o.maxH && m.h > o.maxH) || (o.fitW && m.w > o.w) || (o.w && m.maxWord > o.w * .975))) { s *= .96; m = measure(text, s, o); }
  return { size: s, ...m };
}

// ------------------------------------------------------------------ placeholder art (vector data URLs, never photographs)
const CAM = '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>';
const svgUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
export function photoSlotSrc(w, h, c1, c2, ink) {
  w = Math.max(40, Math.round(w)); h = Math.max(40, Math.round(h));
  const s = Math.min(w, h), ic = clamp(s * .14, 36, 120), k = ic / 24;
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><radialGradient id="r" cx=".3" cy=".25" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".38"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><rect width="${w}" height="${h}" fill="url(#r)"/><circle cx="${r1(w * .82)}" cy="${r1(h * .86)}" r="${r1(s * .34)}" fill="#ffffff" fill-opacity=".1"/><g transform="translate(${r1(w / 2 - ic / 2)} ${r1(h / 2 - ic / 2)}) scale(${r1(k * 100) / 100})" fill="none" stroke="${ink}" stroke-opacity=".62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${CAM}</g></svg>`);
}
export function patternSrc(id, w, h, colors, k = 1) {
  const p = PATTERNS[id]; if (!p) return '';
  const c = { ...p.defaultColors, ...colors };
  w = Math.round(w); h = Math.round(h);
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><pattern id="p" width="${p.tile.w}" height="${p.tile.h}" patternUnits="userSpaceOnUse" patternTransform="scale(${k})">${patternInner(id, c)}</pattern></defs>${colors.noBg ? '' : `<rect width="${w}" height="${h}" fill="${c.bg}"/>`}<rect width="${w}" height="${h}" fill="url(#p)"/></svg>`);
}

// ------------------------------------------------------------------ the builder
const PAIR_BY_ID = Object.fromEntries(Object.entries(PAIRINGS).map(([k, p]) => [p.id || k, p]));
const BASE = { flyer: { w: 850, h: 1100 }, poster: { w: 1800, h: 2400 }, post: { w: 1080, h: 1080 }, story: { w: 1080, h: 1920 }, banner: { w: 1500, h: 500 }, menu: { w: 850, h: 1100 } };
const BLEED_X = 13; // elements that touch the page edge are pushed this far outside so a bleed export has no white sliver

class Builder {
  constructor(page, kind, def, brand) {
    const base = BASE[kind] || BASE.flyer;
    this.page = page; this.kind = kind; this.W = page.w; this.H = page.h;
    this.ar = this.W / this.H; this.mode = this.ar > 1.18 ? 'l' : (this.ar < .88 ? 'p' : 's'); this.tall = this.ar < .6; this.narrow = this.ar < .5;
    this.s = Math.min(this.W / base.w, this.H / base.h);
    this.screen = page.unit === 'px';
    this.m = Math.round(Math.min(this.W, this.H) * (def.margin || .075));
    // story format: keep clear of the interface bars at top and bottom
    this.y0 = this.m + (this.screen && this.ar < .6 ? Math.round(this.H * .06) : 0);
    this.y1 = this.H - this.m - (this.screen && this.ar < .6 ? Math.round(this.H * .09) : 0);
    this.x0 = this.m; this.x1 = this.W - this.m; this.cw = this.x1 - this.x0; this.ch = this.y1 - this.y0;
    this.els = []; this.n = 0; this.bg = '#ffffff';
    // colors and fonts: template defaults, replaced by the user's brand only when the editor marks it custom
    const pal = typeof def.pal === 'string' ? (PALETTES[def.pal] || PALETTES['ivory-noir']).colors : (def.pal || PALETTES['ivory-noir'].colors);
    this.C = { ...pal, ...(def.colors || {}) };
    const pr = typeof def.pair === 'string' ? PAIR_BY_ID[def.pair] || null : null;
    const F = { head: { font: pr ? pr.head : 'inter', weight: pr ? pr.weightHead : 700, ls: pr ? pr.tracking : 0, upper: pr ? !!pr.upper : false, lh: 1.05 }, body: { font: pr ? pr.body : 'inter', weight: pr ? pr.weightBody : 400, ls: 0, upper: false, lh: 1.3 } };
    for (const k of Object.keys(def.fonts || {})) F[k] = { ...(F[k] || F.body), ...def.fonts[k] };
    this.F = F;
    const sample = def.content || {}; let K = { ...sample };
    const b = brand && typeof brand === 'object' ? brand : null;
    if (b) {
      for (const k of ['headline', 'subline', 'cta']) if (typeof b[k] === 'string' && b[k].trim()) K[k] = b[k];
      if (typeof b.name === 'string' && b.name.trim() && b.custom) K.name = b.name;
      if (Array.isArray(b.details)) {
        // details with a '|' carry hidden parts (price, icon, label): a plain text override replaces only the first part
        const sd = sample.details || [], piped = sd.some(d => String(d).includes('|'));
        K.details = sd.map((d, i) => { const o = b.details[i]; if (typeof o !== 'string' || !o.trim()) return d; if (!String(d).includes('|') || o.includes('|')) return o; const parts = String(d).split('|'); parts[0] = o; return parts.join('|'); });
        if (!piped) K.details = K.details.concat(b.details.slice(sd.length, sd.length + 2).filter(x => typeof x === 'string' && x.trim()));
      }
      if (b.custom && b.palette) for (const k of ['bg', 'fg', 'accent', 'muted', 'soft']) if (b.palette[k]) this.C[k] = b.palette[k];
      if (b.custom && b.fonts) { if (b.fonts.head) F.head = { ...F.head, font: b.fonts.head }; if (b.fonts.body) F.body = { ...F.body, font: b.fonts.body }; }
    }
    K.details = K.details || []; this.K = K;
  }
  u(n) { return n * this.s; }
  id(p) { return p + (++this.n); }
  add(el) { this.els.push(el); return el; }
  setBg(p) { this.bg = p; return this; }

  // ---- shapes
  _edge(x, y, w, h) {
    if (this.screen) return { x, y, w, h };
    const e = 1.5; let X = x, Y = y, X2 = x + w, Y2 = y + h;
    if (X <= e) X = -BLEED_X; if (Y <= e) Y = -BLEED_X; if (X2 >= this.W - e) X2 = this.W + BLEED_X; if (Y2 >= this.H - e) Y2 = this.H + BLEED_X;
    return { x: X, y: Y, w: X2 - X, h: Y2 - Y };
  }
  rect(x, y, w, h, fill, o = {}) {
    const b = o.bleed === false ? { x, y, w, h } : this._edge(x, y, w, h);
    return this.add({ id: this.id('r'), type: 'shape', kind: o.kind || 'rect', name: o.name || 'Shape', x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h), rot: o.rot || 0, opacity: o.opacity === undefined ? 1 : o.opacity, radius: o.radius || 0, fill: fill === undefined ? null : fill, stroke: o.stroke || null, shadow: o.shadow || null, sides: o.sides || 5, inner: o.inner || .5, d: o.d || '', flipX: !!o.flipX, flipY: !!o.flipY, blend: o.blend || 'normal' });
  }
  ellipse(x, y, w, h, fill, o = {}) { return this.rect(x, y, w, h, fill, { ...o, kind: 'ellipse', bleed: false }); }
  ring(x, y, w, h, color, thick, o = {}) { return this.rect(x, y, w, h, null, { ...o, kind: 'ellipse', bleed: false, stroke: { color, w: thick } }); }
  hline(x, y, w, color, thick, o = {}) { return this.rect(x, y - thick / 2, w, thick, color, { name: 'Rule', ...o, bleed: o.bleed }); }
  vline(x, y, h, color, thick, o = {}) { return this.rect(x - thick / 2, y, thick, h, color, { name: 'Rule', ...o }); }
  icon(name, x, y, size, color, o = {}) {
    return this.add({ id: this.id('i'), type: 'icon', icon: name.includes(':') ? name : 'lucide:' + name, name: o.name || 'Icon', x: r1(x), y: r1(y), w: r1(size), h: r1(size), rot: o.rot || 0, opacity: o.opacity === undefined ? 1 : o.opacity, fill: null, stroke: { color, w: o.sw || 1.75, cap: 'round', join: 'round' } });
  }
  solid(id, x, y, w, h, color, o = {}) {
    return this.add({ id: this.id('s'), type: 'icon', icon: 'solid:' + id, name: o.name || 'Shape', x: r1(x), y: r1(y), w: r1(w), h: r1(h), rot: o.rot || 0, opacity: o.opacity === undefined ? 1 : o.opacity, flipX: !!o.flipX, flipY: !!o.flipY, fill: color, stroke: null, shadow: o.shadow || null });
  }
  qr(x, y, size, o = {}) {
    return this.add({ id: this.id('q'), type: 'qr', name: 'QR code', data: o.data || this.K.url || 'https://example.com', x: r1(x), y: r1(y), w: r1(size), h: r1(size), fg: o.fg || '#111111', bg: o.bg === undefined ? '#ffffff' : o.bg, ecc: 'M', radius: o.radius || 0, style: o.style || 'square', quiet: o.quiet === undefined ? 1 : o.quiet });
  }
  // A framed QR with a caption: card at (x,y), square qr of `size`, caption underneath. Returns the bottom y.
  qrCard(x, y, size, caption, o = {}) {
    const pad = size * .1, cap = o.cap === false ? 0 : size * .27;
    if (o.plate !== false) this.rect(x, y, size + pad * 2, size + pad * 2 + cap, o.plate || '#ffffff', { name: 'QR plate', radius: o.radius === undefined ? size * .06 : o.radius, bleed: false });
    this.qr(x + pad, y + pad, size, { fg: o.fg || '#111111', bg: o.qrbg === undefined ? '#ffffff' : o.qrbg, radius: 0 });
    if (cap) this.txt(caption, x + pad * .5, y + size + pad * 1.55, size + pad, { size: size * .125, role: 'body', weight: 600, align: 'center', fill: o.capFill || '#111111', lh: 1.1, fit: true, name: 'QR caption' });
    return y + size + pad * 2 + cap;
  }
  // QR card in the bottom-right (or bottom-left) corner of `rect`; returns { card, rect } where rect is what is left above it.
  qrFoot(rect, o = {}) {
    const size = o.size || this.u(112), pad = size * .1, cardW = size + pad * 2, cardH = size + pad * 2 + (o.cap === false ? 0 : size * .27);
    const x = o.side === 'left' ? rect.x : o.side === 'center' ? rect.x + (rect.w - cardW) / 2 : rect.x + rect.w - cardW, y = rect.y + rect.h - cardH;
    this.qrCard(x, y, size, o.caption || this.K.cta || 'Scan to learn more', o);
    return { card: { x, y, w: cardW, h: cardH }, rect: { x: rect.x, y: rect.y, w: rect.w, h: rect.h - cardH - (o.gap === undefined ? this.m * .5 : o.gap) } };
  }
  photo(x, y, w, h, o = {}) {
    const c1 = o.c1 || mix(this.C.soft || this.C.bg, this.C.accent, .18), c2 = o.c2 || mix(this.C.soft || this.C.bg, this.C.accent, .5);
    const ink = o.ink || (contrast(c2, '#ffffff') > contrast(c2, '#111111') ? '#ffffff' : '#222222');
    const b = o.bleed === false ? { x, y, w, h } : this._edge(x, y, w, h);
    return this.add({ id: this.id('ph'), type: 'image', name: 'Photo slot', src: photoSlotSrc(b.w, b.h, c1, c2, ink), x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h), rot: o.rot || 0, opacity: 1, fit: 'cover', mask: o.mask || 'none', radius: o.radius || 0, stroke: o.stroke || null, shadow: o.shadow || null });
  }
  pattern(id, x, y, w, h, o = {}) {
    const b = o.bleed === false ? { x, y, w, h } : this._edge(x, y, w, h);
    const k = (o.k || 1) * Math.max(.5, this.s * (this.kind === 'poster' ? 1.4 : 1));
    return this.add({ id: this.id('pt'), type: 'image', name: 'Pattern', src: patternSrc(id, b.w, b.h, o.colors || {}, k), x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h), rot: 0, opacity: o.opacity === undefined ? 1 : o.opacity, fit: 'cover', mask: 'none', radius: o.radius || 0, locked: false });
  }

  // ---- text
  _role(o) { const r = this.F[o.role || 'body'] || this.F.body; return { font: o.font || r.font, weight: o.weight || r.weight || 400, ls: o.ls !== undefined ? o.ls : (r.ls || 0), upper: o.upper !== undefined ? o.upper : !!r.upper, lh: o.lh || r.lh || 1.2, italic: o.italic !== undefined ? o.italic : !!r.italic }; }
  // text element with its height estimated; size is in final du
  txt(text, x, y, w, o = {}) {
    const r = this._role(o); const size = o.size || 24;
    const m = measure(text, size, { ...r, w });
    const one = o.fit === true || o.maxLines === 1;
    const el = {
      id: this.id('t'), type: 'text', name: o.name || String(text).replace(/\s+/g, ' ').slice(0, 28), text: String(text), x: r1(x), y: r1(y), w: r1(w), h: r1(m.h),
      font: r.font, weight: r.weight, italic: r.italic, size: r1(size), fill: o.fill || this.C.fg, align: o.align || 'left', lh: r.lh, ls: r.ls, upper: r.upper, curve: o.curve || 0,
      fit: one ? 'shrink' : 'none', stroke: o.stroke || null, bg: o.bgPill || null, autoH: true, rot: o.rot || 0, opacity: o.opacity === undefined ? 1 : o.opacity, shadow: o.shadow || null, blend: o.blend || 'normal',
    };
    return this.add(el);
  }
  // rotated text centred on (cx, cy)
  vtxt(text, cx, cy, w, o = {}) { const e = this.txt(text, cx - w / 2, cy, w, { ...o, rot: o.rot === undefined ? -90 : o.rot }); e.y = r1(cy - e.h / 2); return e; }

  // Vertical flow of text and rows inside a rectangle. Items (sizes are base units, scaled to this page):
  //   { t, size, role, font, weight, fill, align, upper, ls, lh, italic, maxLines, mt, w (fraction), min, icon, iconColor, name }
  //   { h, draw(g) } custom block (g = {x,y,w,h,k,s}), { gap } extra space
  // The block shrinks as one (all sizes together, down to minK) when it does not fit the rectangle height.
  stack(rect, items, o = {}) {
    const S = this.s, align = o.align || 'left', valign = o.valign || 'top', minK = o.minK || .5;
    const measureAll = k => {
      let total = 0; const rows = [];
      items.forEach((it, i) => {
        const mt = i === 0 ? 0 : (it.mt === undefined ? (o.gap === undefined ? 14 : o.gap) : it.mt) * S * k + (it.gap || 0) * S * k;
        let row;
        if (it.t !== undefined) {
          const r = this._role({ ...it, role: it.role });
          const iconW = it.icon ? (it.size * S * k * 1.55) : 0;
          const w = rect.w * (it.w || 1) - iconW;
          const f = fitSize(it.t, it.size * S * k, { ...r, w, maxLines: it.maxLines, min: (it.min || it.size * .5) * S * k, fitW: it.maxLines === 1 });
          row = { it, mt, size: f.size, h: f.h, w, iconW, r };
        } else row = { it, mt, h: (it.h || 0) * S * k, size: 0, w: rect.w, iconW: 0 };
        rows.push(row); total += mt + row.h;
      });
      return { total, rows };
    };
    let k = 1, mm = measureAll(1);
    if (mm.total > rect.h) { while (mm.total > rect.h && k > minK) { k -= .04; mm = measureAll(k); } }
    else { const gmax = o.grow === undefined ? 1.6 : o.grow; while (k < gmax) { const t = measureAll(k + .04); if (t.total > rect.h * (o.fill || .93)) break; k += .04; mm = t; } }
    let extra = 0;
    if (o.spread && mm.total < rect.h) {
      const gaps = mm.rows.reduce((a, r, i) => a + (i ? r.mt : 0), 0);
      if (gaps > 0) { const f = Math.min(o.spreadMax || 2.2, 1 + (rect.h - mm.total) / gaps); mm.rows.forEach((r, i) => { if (i) r.mt *= f; }); mm.total += gaps * (f - 1); }
    }
    let y = rect.y; const left = rect.h - mm.total;
    if (valign === 'middle') y += left / 2; else if (valign === 'bottom') y += left;
    const top = y; const out = [];
    for (const r of mm.rows) {
      y += r.mt; const it = r.it;
      if (it.t !== undefined) {
        const w = r.w * 1, wFull = rect.w * (it.w || 1);
        const ax = it.ax || align;
        let x = rect.x + (ax === 'center' ? (rect.w - wFull) / 2 : ax === 'right' ? rect.w - wFull : 0);
        if (it.icon) {
          const ic = r.size * 1.1; this.icon(it.icon, x, y + r.size * .12, ic, it.iconColor || this.C.accent, { sw: it.sw || 1.75 });
          x += r.iconW;
        }
        const el = this.txt(it.t, x, y, w, { role: it.role, font: it.font, weight: it.weight, fill: it.fill, align: it.talign || (it.icon ? 'left' : align), upper: it.upper, ls: it.ls, lh: it.lh, italic: it.italic, size: r.size, maxLines: it.maxLines, name: it.name, stroke: it.stroke, opacity: it.opacity, bgPill: it.bgPill });
        out.push(el);
      } else if (it.draw) it.draw({ x: rect.x, y, w: rect.w, h: r.h, k, s: S * k, align });
      y += r.h;
    }
    return { top, bottom: y, k, rows: out, left: rect.y + rect.h - y };
  }

  // Rotate already-placed elements about (cx, cy) by deg (centres move, each element's own rotation is added).
  rotateAbout(els, cx, cy, deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    for (const e of els) {
      const mx = e.x + e.w / 2 - cx, my = e.y + e.h / 2 - cy;
      e.x = r1(cx + mx * c - my * sn - e.w / 2); e.y = r1(cy + mx * sn + my * c - e.h / 2); e.rot = (e.rot || 0) + deg;
    }
    return els;
  }
  // Round stamp / price badge: a solid burst (or any solid id) with centred, optionally tilted text. lines = stack items (base units).
  badge(cx, cy, d, lines, o = {}) {
    const first = this.els.length;
    this.solid(o.shape || 'burst-16', cx - d / 2, cy - d / 2, d, d, o.fill || this.C.accent, { name: 'Badge', shadow: o.shadow });
    const r = this.stack({ x: cx - d * (o.tw || .34), y: cy - d * (o.th || .3), w: d * 2 * (o.tw || .34), h: d * 2 * (o.th || .3) }, lines, { align: 'center', valign: 'middle', gap: 0, grow: 1.7, minK: .4 });
    if (o.rot) this.rotateAbout(this.els.slice(first), cx, cy, o.rot);
    return r;
  }
  // Two regions: art + text. Portrait: art on top; landscape: art on the left; square: art on top but shorter.
  split(frac, o = {}) {
    const f = this.mode === 'l' ? (o.lfrac === undefined ? .5 : o.lfrac) : this.mode === 's' ? (o.sfrac === undefined ? Math.max(.3, frac - .12) : o.sfrac) : frac;
    const m = this.m, gap = o.gap === undefined ? m * .9 : o.gap;
    if (this.mode === 'l') {
      const aw = Math.round(this.W * f);
      return o.flip ? { art: { x: this.W - aw, y: 0, w: aw, h: this.H }, txt: { x: m, y: this.y0, w: this.W - aw - m - gap, h: this.ch } } : { art: { x: 0, y: 0, w: aw, h: this.H }, txt: { x: aw + gap, y: this.y0, w: this.W - aw - gap - m, h: this.ch } };
    }
    const ah = Math.round(this.H * f);
    return o.flip ? { art: { x: 0, y: this.H - ah, w: this.W, h: ah }, txt: { x: m, y: this.y0, w: this.cw, h: this.H - ah - gap - this.y0 } } : { art: { x: 0, y: 0, w: this.W, h: ah }, txt: { x: m, y: ah + gap, w: this.cw, h: this.y1 - ah - gap } };
  }
  // Footer strip rectangle (for QR / contact rows)
  bottomBand(h) { return { x: 0, y: this.H - h, w: this.W, h }; }
  result() { return { bg: this.bg, els: this.els }; }
}

export function createBuilder(page, kind, def, brand) { return new Builder(page, kind, def || {}, brand); }

// ---------------------------------------------------------------- shared pieces
// Rows of pill chips (labels is an array of rows, each an array of strings). Use as a stack item: { h: chipsH(rows, size), draw: g => chips(B, g, rows, ...) }.
export const chipsH = (rows, size = 22, gap = 12) => rows.length * (size * 2 + gap) - gap;
export function chips(B, g, rows, o) {
  const labels = rows.flat(), fam = { font: B.F.body.font, weight: o.weight || 600, w: 1e9 };
  let size = o.size * g.s, lay;
  for (let tries = 0; tries < 12; tries++) {   // greedy wrap into at most two rows, shrink until it fits
    const padX = size * .8, gp = o.gap * g.s, rowsOut = [[]]; let cur = 0;
    labels.forEach(l => { const w = measure(l, size, fam).w * 1.05 + padX * 2; if (cur && cur + gp + w > g.w) { rowsOut.push([]); cur = 0; } rowsOut[rowsOut.length - 1].push([l, w]); cur += (cur ? gp : 0) + w; });
    lay = { rows: rowsOut, padX, gp }; if (rowsOut.length <= rows.length) break; size *= .92;
  }
  const hgt = size * 2;
  lay.rows.forEach((row, ri) => {
    const total = row.reduce((a, c) => a + c[1], 0) + lay.gp * (row.length - 1);
    let x = g.x + (o.align === 'center' ? (g.w - total) / 2 : 0); const y = g.y + ri * (hgt + lay.gp);
    row.forEach(([l, w]) => {
      B.rect(x, y, w, hgt, o.fill, { radius: hgt / 2, stroke: o.stroke || null, name: 'Chip', bleed: false });
      B.txt(l, x + lay.padX, y + (hgt - size * 1.2) / 2, w - lay.padX * 2 + 6, { size, weight: o.weight || 600, fill: o.color, lh: 1.2, maxLines: 1, name: l });
      x += w + lay.gp;
    });
  });
}
// A row of icon + label columns (feature strip). items = [[icon, label], ...]
export function features(B, g, items, o) {
  const n = items.length, cw = g.w / n, ic = Math.min(cw * .5, g.h * .46);
  items.forEach(([icon, label], i) => {
    const cx = g.x + cw * i + cw / 2;
    B.icon(icon, cx - ic / 2, g.y, ic, o.color, { sw: o.sw || 1.6 });
    B.txt(label, g.x + cw * i, g.y + ic + g.h * .1, cw, { size: Math.min(g.h * .3, cw * .24), weight: 600, fill: o.text || o.color, align: 'center', maxLines: 1, name: label });
  });
}
// 2-column (or n-column) cards: items = [[icon, title, sub?]]
export function cards(B, g, items, o) {
  const cols = o.cols || 2, rows = Math.ceil(items.length / cols), gap = g.s * (o.gap || 14), cw = (g.w - gap * (cols - 1)) / cols, chh = (g.h - gap * (rows - 1)) / rows;
  items.forEach((it, i) => {
    const x = g.x + (i % cols) * (cw + gap), y = g.y + Math.floor(i / cols) * (chh + gap);
    B.rect(x, y, cw, chh, o.fill, { radius: o.radius === undefined ? g.s * 14 : o.radius, stroke: o.stroke || null, name: 'Card', bleed: false });
    const ic = Math.min(chh * .42, cw * .26); B.icon(it[0], x + cw * .08, y + chh * .14, ic, o.icon, { sw: 1.7 });
    B.stack({ x: x + cw * .08, y: y + chh * .14 + ic + chh * .06, w: cw * .86, h: chh * .86 - ic - chh * .12 }, [{ t: it[1], size: o.size || 22, weight: 700, fill: o.color, maxLines: 2, lh: 1.15 }, ...(it[2] ? [{ t: it[2], size: (o.size || 22) * .82, fill: o.sub || o.color, mt: 3, maxLines: 2 }] : [])], { grow: 1.2, valign: 'top' });
  });
}


// ------------------------------------------------------------------ templates and fitToPage
// def = { id, name, cat, tags, page:'letter', pal:'ivory-noir'|colors, pair:'maison'|null, fonts:{role:{...}}, colors:{...}, content:{...}, margin, layout(B, C, K, F) }
export function defineTemplate(def, kind, pages) {
  const list = pages || (kind === 'poster' ? POSTER_PAGES : FLYER_PAGES);
  const designPage = typeof def.page === 'string' ? (pageById(list, def.page) || list[0]) : (def.page || list[0]);
  const t = {
    id: def.id, name: def.name, cat: def.cat, tags: def.tags || [], page: designPage.id === 'custom' ? { w: designPage.w, h: designPage.h } : designPage.id, paid: false,
    build(brand, page) {
      const p = page && page.w > 0 && page.h > 0 ? page : designPage;
      const B = createBuilder(p, kind, def, brand);
      def.layout(B, B.C, B.K, B.F);
      return sanitize(B.result(), p);
    },
  };
  return t;
}

// Clamp numbers, drop elements that cannot be drawn. Keeps a build from ever returning NaN geometry.
export function sanitize(built, page) {
  const ok = v => Number.isFinite(v);
  const els = (built.els || []).filter(e => e && ok(e.x) && ok(e.y) && ok(e.w) && ok(e.h) && e.w >= 0 && e.h >= 0);
  return { bg: built.bg === undefined ? '#ffffff' : built.bg, els };
}

// Linear fallback for builds that ignore the page: scale everything by min(sx, sy) and centre it.
export function scaleBuilt(built, from, to) {
  const sx = to.w / from.w, sy = to.h / from.h, s = Math.min(sx, sy), ox = (to.w - from.w * s) / 2, oy = (to.h - from.h * s) / 2;
  const scale = e => {
    const c = { ...e, x: e.x * s + ox, y: e.y * s + oy, w: e.w * s, h: e.h * s };
    if (e.type === 'text') c.size = e.size * s;
    if (e.type === 'group') c.els = (e.els || []).map(k => ({ ...k, x: k.x, y: k.y }));
    return c;
  };
  const bgBox = { id: 'fit_bg', type: 'shape', kind: 'rect', name: 'Background', x: 0, y: 0, w: to.w, h: to.h, fill: typeof built.bg === 'string' || (built.bg && built.bg.type) ? built.bg : '#ffffff', stroke: null };
  return { bg: built.bg, els: [bgBox, ...(built.els || []).map(scale)] };
}

// Re-flow a template build to `page`. Templates made with defineTemplate lay themselves out for the page they are given;
// older style builds (one argument) are scaled linearly. With a brand the result is returned directly, without one a function brand => result.
export function fitToPage(templateBuild, page, brand) {
  const fn = typeof templateBuild === 'function' ? templateBuild : (templateBuild && templateBuild.build);
  const self = templateBuild && templateBuild.build ? templateBuild : null;
  const run = b => {
    if (!fn) return { bg: '#ffffff', els: [] };
    const aware = fn.length >= 2 || !!self;
    if (aware) return sanitize(fn.call(self, b, page), page);
    const built = fn.call(self, b);
    const from = (self && typeof self.page === 'object' && self.page) || { w: 850, h: 1100 };
    return sanitize(scaleBuilt(built, from, page), page);
  };
  return brand === undefined ? run : run(brand);
}
