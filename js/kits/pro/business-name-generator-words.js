// Business name generator: the word lists. Everything here is hand-picked; meanings are shown to the visitor, so keep them accurate.
// Feelings: m modern, c classic, l luxury, p playful, n natural, b bold, q calm, w warm, t technical, v vintage.
// Themes (used for taglines): L light, W water, E earth, F flight or speed, H hearth, C craft, D direction, G growth, S stillness, J joy, T trust.
export const MOODS = [
  ['any', 'Any feeling'], ['modern', 'Modern and clean'], ['classic', 'Classic and trusted'], ['luxury', 'Luxury and refined'], ['playful', 'Playful and fun'],
  ['natural', 'Natural and earthy'], ['bold', 'Bold and strong'], ['calm', 'Calm and gentle'], ['warm', 'Warm and friendly'], ['tech', 'Smart and technical'], ['vintage', 'Vintage and nostalgic'],
];
export const MOOD_CODE = { modern: 'm', classic: 'c', luxury: 'l', playful: 'p', natural: 'n', bold: 'b', calm: 'q', warm: 'w', tech: 't', vintage: 'v' };

const rows = s => s.trim().split('\n').map(l => l.split('|'));
export const LEX = Object.fromEntries(rows(`
acorn|the small seed an oak grows from|nwp|G
alder|a tree that thrives beside water|ncq|G
almond|a pale, delicate nut and blossom|nwl|G
amber|fossil resin with a golden glow|lwv|L
anchor|what holds a ship steady|cbv|T
anvil|the block a smith shapes metal on|bv|C
apron|what a maker ties on before work|wv|C
apricot|a soft orange summer fruit|wpn|J
arbor|a shaded garden shelter|ncq|G
arrow|a straight path to a target|bmt|D
ash|a strong, pale hardwood|nmq|E
aster|a star-shaped flower|nlq|G
atlas|a book of maps|cbt|D
badger|a determined animal that digs deep|bpn|T
banjo|a bright, twangy instrument|pv|J
barley|a grain used for bread and beer|nwv|G
basil|a fragrant kitchen herb|nwp|G
basin|a wide bowl that gathers water|qnm|W
bayberry|a shrub whose wax makes scented candles|nvw|G
beacon|a light that guides people in|bcwt|L
beaver|nature's best known builder|pbn|C
bell|a clear sound that carries|cwv|S
birch|a slender tree with white bark|nmq|G
biscuit|a small, comforting bake|pwv|H
bison|a powerful animal of the plains|bn|T
bloom|a flower fully open|nwl|G
bobbin|the spool that feeds a sewing machine|pvw|C
bonnet|an old-fashioned hat, or a car's hood in Britain|vp|J
bough|a main branch of a tree|nqc|G
bramble|a wild blackberry bush|nwv|G
brass|a warm golden metal|vbl|C
briar|a thorny wild rose|nvl|G
bright|full of light|mpw|L
brook|a small, clear stream|nqc|W
bumble|a round, cheerful bee|pw|J
button|a small fastener with big charm|pvw|C
cairn|a pile of stones that marks a trail|nbq|D
candor|honest, open speech|mct|T
canopy|the leafy roof of a forest|nqm|G
canvas|the cloth a painting begins on|mvn|C
canyon|a deep valley cut by a river|bn|E
caper|a playful leap, and a salty kitchen bud|pv|J
cardinal|a main compass point and a red songbird|cb|D
cedar|a fragrant, long-lasting wood|ncq|G
cinder|a glowing piece of coal|bvw|H
cinnamon|a sweet, warming spice|wvn|H
clay|the earth potters shape by hand|nmq|E
clover|a lucky green field plant|nwp|G
cobalt|a deep, vivid blue|mbl|C
comet|a bright traveller across the sky|bpt|F
compass|the tool that points the way|cbv|D
copper|a warm metal that ages beautifully|vwb|C
coral|living reef in warm colors|nlp|W
cotton|soft, breathable natural cloth|nwq|C
cove|a small sheltered bay|qnm|W
crane|a tall, graceful bird, and a machine that lifts|cbq|F
crumb|the soft inside of a loaf|wp|H
crystal|a clear, precise mineral|lmt|L
cypress|a tall evergreen of the Mediterranean|ncl|G
dahlia|a full, layered garden flower|lnv|G
daisy|a simple, cheerful flower|pnw|J
dapple|spots of light through leaves|npq|L
dawn|the first light of day|qmw|L
dew|fresh drops at daybreak|nqm|W
dory|a small, sturdy fishing boat|vwn|W
dove|a gentle bird and symbol of peace|qlc|S
drift|to move easily with the current|qmn|W
dune|a sand hill shaped by wind|nqm|E
dusk|the soft light after sunset|qlv|L
eagle|a bird known for sharp sight|bc|F
echo|a sound that comes back|mtq|S
elder|a hedgerow tree and a word for wisdom|ncv|T
elm|a broad, graceful shade tree|ncq|G
ember|the glowing heart of a fire|wbl|H
fable|a short story with a lesson|pvw|J
falcon|the fastest bird in a dive|bt|F
feather|light, soft and precise|qlp|F
fennel|a sweet, aniseed-scented herb|nqw|G
fern|a soft woodland plant|nqm|G
fiddle|a folk violin|pv|J
finch|a small, quick songbird|pmn|F
fir|an evergreen forest tree|nqm|G
flax|the blue-flowered plant linen comes from|nqm|G
flint|the stone that starts a fire|bnm|H
forge|where metal is heated and shaped|bvt|C
fox|a quick, clever animal|pbm|F
frost|fine ice crystals on a cold morning|mbq|S
gable|the pointed end of a roof|cvm|H
gale|a strong, driving wind|bt|F
garnet|a deep red gemstone|lvb|C
ginger|a bright, warming root spice|pwn|H
glade|an open, sunlit space in a forest|nqm|L
gold|the metal that never tarnishes|lcb|L
goose|a loyal bird that travels in formation|pvw|F
granite|a hard, enduring stone|bcn|E
grove|a small group of trees|nqc|G
gull|a bird of harbors and coasts|nmp|F
harbor|a safe place for ships|cqw|W
hare|a famously fast field animal|pnb|F
harrow|a farm tool that readies the soil|bnv|G
harvest|the reward of a season's work|nwc|G
hawk|a sharp-eyed hunter|bm|F
hazel|a nut tree and a warm brown|nwv|G
hearth|the fireplace at the center of a home|wcv|H
heath|open land covered in heather|nqc|E
heather|a purple moorland flower|nqv|G
helm|the wheel that steers a ship|bct|D
heron|a patient, elegant wading bird|qnl|S
hollow|a small, sheltered valley|qnv|E
honey|nature's golden sweetener|wpn|J
horizon|the line where land meets sky|mbt|D
indigo|a deep blue plant dye|lmv|C
iris|a tall flower named after the rainbow|lnq|G
iron|a strong, honest metal|bvc|C
ivory|a warm, creamy white|lqc|L
ivy|an evergreen climber|ncv|G
jasmine|a sweet, night-scented flower|lnq|G
juniper|an aromatic evergreen berry|nmv|G
keel|the backbone of a ship|bct|T
kernel|the core of a seed, and of a computer|tn|G
kestrel|a small falcon that hovers with precision|bnm|F
kettle|the pot that starts a gathering|wvp|H
kindle|to light a fire or an interest|wm|H
kiln|the oven that hardens clay|bnv|H
kite|a light frame that rides the wind|pmw|F
lantern|a light you can carry|wvq|L
lark|a bird that sings at daybreak, and a bit of fun|pwn|J
larkspur|a tall blue wildflower|nlv|G
laurel|the leaf that crowned winners|clv|T
lemon|a sharp, sunny fruit|pmn|J
lilac|a fragrant spring blossom|lqv|G
lily|a pure, elegant flower|lnq|G
linden|a shade tree with honey-scented flowers|ncq|G
linen|cool, natural cloth woven from flax|nql|C
lodestar|a star used to navigate, usually the North Star|cbt|D
loft|an open, airy upper space|mqb|E
loom|the frame cloth is woven on|nvm|C
lotus|a flower that rises clean from still water|qln|S
lumen|the unit that measures light|mtl|L
magpie|a bird famous for collecting treasures|pvb|J
maple|a tree of sweet syrup and red leaves|nwc|G
marble|a veined stone used for sculpture|lcm|E
maren|a name linked with the sea|qln|W
marigold|a bright orange garden flower|nwv|J
marlin|a fast ocean fish|bn|W
marrow|the core of something|bwv|T
mason|a skilled worker in stone|cbv|C
meadow|a field of grass and wildflowers|nqw|G
mercer|an old word for a cloth merchant|cvl|C
meridian|a line used to measure position on the globe|cbt|D
mesa|a flat-topped hill|bnm|E
millet|a small, ancient grain|nwm|G
mint|a cool, fresh herb, and brand new|mpn|G
mist|fine, quiet water in the air|qnl|W
moss|soft green growth on stone|nqm|G
mulberry|the tree whose leaves feed silkworms|nvl|G
nectar|the sweet liquid in a flower|nlp|G
needle|the finest tool in sewing|vbm|C
nest|a safe place built with care|wnq|H
nettle|a hardy wild plant|npb|G
nimbus|a bright cloud or halo|mtl|L
north|the direction every map starts from|mbc|D
nova|a star that suddenly brightens|mbt|L
nutmeg|a warm baking spice|wvn|H
oak|a tree that stands for strength|cbn|T
oat|a wholesome, humble grain|nwq|G
olive|a silver-leaved tree and a sign of peace|nlc|G
onyx|a polished black stone|lbm|E
opal|a gemstone that shifts color|lqm|L
orchard|a planted field of fruit trees|nwc|G
otter|a playful river animal|pnw|J
owl|a quiet symbol of wisdom|cvp|T
paddle|what moves a small boat forward|pnv|W
paper|where every idea begins|mvq|C
parsley|a fresh green kitchen herb|npw|G
pearl|a gem formed slowly inside a shell|lqc|L
pebble|a small stone smoothed by water|npq|E
pennant|a small flag of achievement|vpb|J
penny|a small coin with everyday charm|pvw|T
peony|a lush, many-petalled flower|lnv|G
pepper|a lively, sharp spice|pbw|J
petal|the soft part of a flower|qln|G
pewter|a soft grey metal used for tableware|vqc|C
pickle|something crisp, sharp and fun|pv|J
pigeon|a bird that always finds its way home|pv|F
pilot|the person who steers|bmt|D
pine|a tall, fresh-scented evergreen|nbm|G
pivot|the point that everything turns on|mbt|D
plover|a small, quick shoreline bird|nqm|F
plum|a dark, sweet fruit, and a prize|plv|J
plume|a showy feather|lpv|F
pollen|the fine gold dust that starts new growth|npm|G
poppy|a bright field flower|pnw|J
prairie|wide, open grassland|nbv|E
primrose|one of the first flowers of spring|nvl|G
prism|glass that turns light into color|mtp|L
quarry|the place good stone comes from|bnv|E
quartz|a clear, precise crystal used in clocks|mtl|E
quill|a feather used as a pen|vcl|C
quince|a fragrant, old-fashioned fruit|vnl|G
rabbit|a quick, soft-footed animal|pwv|J
raven|a clever black bird|blv|F
reed|a slender plant that bends without breaking|nqm|G
relay|a race where each runner passes the baton|tmb|F
ribbon|a strip of silk that finishes a gift|lpv|C
ridge|the long, high line of a hill|bnm|E
river|water that keeps moving forward|nqb|W
robin|a friendly garden bird|wnp|J
rook|a clever bird, and the castle in chess|bvc|T
rosewood|a rich, fragrant hardwood|lvn|C
rowan|a tree planted for good luck|ncq|G
rudder|the part that steers a boat|btc|D
rye|a dark, hearty grain|nvm|G
sable|a deep, soft black|lbv|E
saddle|a seat made for long journeys|vbn|C
saffron|the most prized spice, a deep gold|lwn|H
sage|a grey-green herb, and a word for wise|nqc|T
sail|cloth that turns wind into motion|qnb|W
salt|the oldest seasoning|nmb|E
sapling|a young tree|npw|G
satin|a smooth, glossy weave|lqv|C
seed|where every plant starts|nmw|G
sequoia|one of the tallest trees on earth|bnc|G
shale|a layered, fine-grained rock|nbm|E
sienna|an earthy red-brown pigment|nlv|E
signal|a clear message that gets through|tmb|D
silk|the finest natural thread|lqc|C
silver|a bright, precious metal|lcm|C
slate|a smooth grey stone, and a fresh start|mbq|E
solstice|the longest or shortest day of the year|lnq|L
sorrel|a lemony leaf, and a reddish brown|nvm|G
spark|the first flash of a fire|pbtm|L
sparrow|a small, familiar songbird|nwv|F
spindle|the rod that twists fiber into thread|vnc|C
spoke|what connects a wheel's hub to its rim|mbt|C
sprout|a brand new shoot|pnw|G
spruce|an evergreen, and a word for neat|nmc|G
starling|a bird that flies in shifting, shining flocks|nlq|F
steel|refined, dependable metal|bmt|T
stoke|to feed a fire|bw|H
stone|solid ground, slow to change|ncb|E
summit|the highest point|bct|D
swallow|a graceful bird that returns each spring|nqv|F
swift|a bird that can fly for months without landing|mbt|F
sycamore|a broad, long-lived shade tree|nvc|G
tallow|the fat early candles were made from|vnw|H
tandem|two working together|mtp|T
teal|a small duck, and a calm blue-green|mqn|W
tern|a seabird that crosses oceans|mnq|F
thicket|a dense cluster of shrubs|npv|G
thimble|the cap that protects a sewer's finger|pvw|C
thistle|a tough, bright purple wildflower|nvb|G
thread|the line that holds things together|mvq|C
thrush|a bird loved for its song|nqv|S
thyme|a small, sturdy kitchen herb|nqw|G
tide|the steady rise and fall of the sea|qnm|W
timber|wood ready to build with|bnv|C
topaz|a golden gemstone|lvm|L
trellis|a frame that helps plants climb|nqc|G
trestle|a strong frame that carries weight|bvc|C
true|accurate, level and honest|cmw|T
truffle|a rare find from under the oak|lpn|J
tulip|a clean, simple spring flower|mpn|G
tundra|a wide northern plain|bnm|E
umber|a natural brown pigment|nlv|E
vale|a wide, green valley|nqc|E
vector|a quantity with size and direction|tmb|D
velvet|a soft, rich fabric|lvq|C
verge|the edge where something begins|mnb|D
vesper|the evening star|lqv|L
violet|a small, fragrant purple flower|lvn|G
walnut|a dark, handsome wood|cvl|C
warbler|a small bird known for its song|npv|J
waxwing|a sleek, silky-feathered bird|nlv|F
wheat|the grain behind most bread|nwc|G
whistle|a clear, cheerful note|pvw|J
wicker|woven willow used for baskets|nvw|C
willow|a graceful tree that bends in the wind|nqw|G
winter|the quiet, clear season|mql|S
wisteria|a climbing plant with hanging purple flowers|lvn|G
wolf|a loyal, tireless pack animal|bn|T
wren|a tiny bird with a big voice|nmqw|F
yarrow|a feathery meadow herb|nvq|G
yonder|the place just over the next hill|vpn|D
zephyr|a light west wind|lqm|F
zinnia|a bright, long-lasting garden flower|pnv|J
`).map(([w, gloss, moods, th]) => [w, { gloss, moods, th }]));

// Second halves for joined names, with what each adds.
export const TAILS = Object.fromEntries(rows(`
bank|a riverside|qn
barn|a roomy country building|vn
bell|a clear note|vw
bench|where the making happens|vbm
berry|a small, sweet fruit|nwp
bird|light and lively|pn
bloom|a flower opening|nlw
board|a place to gather or build|mv
bound|on the way somewhere|bm
bridge|a connection between two sides|cbt
bright|full of light|mpw
brook|a small, clear stream|nqc
cart|goods on the move|pv
case|a safe container|cv
cast|a shape poured in metal|bv
cloth|woven material|nqv
coat|a protective layer|nv
cove|a sheltered bay|nqm
craft|skilled hand work|nvb
crest|the top of a wave or hill|cbl
crumb|the soft inside of a loaf|wp
cup|a daily ritual|wpm
dale|a broad valley|cnq
den|a snug home|wpn
fall|gentle descent|qn
fare|good food, and travel|vwc
field|open, workable land|cnv
fin|clean movement through water|mn
fire|energy and warmth|bw
flock|a group that moves together|pn
fold|a neat layer, and a group you belong to|mqn
ford|a safe crossing|cnv
forge|where strong things are shaped|bvt
fork|a table tool, and a choice of path|wmv
form|shape and structure|mbt
foundry|a workshop for casting metal|bvt
frame|structure that shows things well|mbt
gate|an entrance|cbt
glow|soft, steady light|wlq
grain|the pattern in wood, and the start of bread|nvw
grid|an ordered structure|tmb
grove|a small group of trees|nqc
guard|careful protection|cb
hall|a place people gather|cv
hatch|a new start|pmt
haven|a safe, welcoming place|qcw
hearth|the center of a home|wcv
hem|the finished edge of a garment|vqm
hive|busy, shared work|pwt
hollow|a sheltered valley|nqv
house|a home for the work|cmw
keep|the strongest part of a castle|cbv
key|the thing that opens|mct
kiln|the oven that hardens clay|nvb
kin|family|wnm
kitchen|where people gather and cook|wv
lab|a place to test ideas|mt
land|a place of its own|pcn
lane|a small, friendly street|cwv
larder|a well-stocked food store|vwc
leaf|new, natural growth|nqm
ledger|a book of careful accounts|cvt
light|clarity and warmth|mqw
line|a clear, continuous path|mtc
loaf|honest, baked food|wpv
lock|security|cbt
loft|an open, airy space|mqb
logic|clear reasoning|tm
loom|the frame cloth is woven on|nvq
loop|a cycle that keeps going|mtp
lore|stories passed down|vnl
mark|a sign of quality|cbm
meadow|a field of wildflowers|nqw
mere|an old word for a lake|nql
mill|where raw things become useful|nvc
mint|fresh and new|mp
nest|a home built with care|wnq
notch|a cut above|bpm
page|a fresh sheet|mvc
pane|a clear sheet of glass|mv
pass|a way through the mountains|bnc
patch|a small plot of ground|npw
path|a way forward|mqt
paw|a friendly animal foot|pw
peak|the highest point|bnm
pen|the tool ideas are written with|vcm
pin|a small thing that holds|pvm
pine|a tall evergreen|nbm
plate|what good food is served on|mvw
point|a clear position|cbt
port|a place where goods arrive|cbt
post|a fixed marker, and the mail|vcm
press|where ideas are printed|vcb
quarter|a district with character|cvl
reach|how far something carries|mbt
ridge|a long, high line|bnc
rise|upward movement|mbw
road|the way there|bvn
room|space to be yourself|mqw
root|a deep, steady base|nwb
row|a line of neighboring houses|cvm
scale|growth, balance and measure|mt
seam|the line that joins two pieces|mvq
shade|cool shelter|nql
shed|where projects begin|vnp
shelf|a place for well-chosen things|mvw
shell|natural protection|nql
shore|where land meets water|nqc
side|a place beside something|mcw
skein|a loose coil of yarn|nvq
skin|the body's own surface|mqn
sling|carried with ease|pm
smith|a maker by trade|cvb
song|something people remember|qnv
spire|a tall point on the skyline|clb
spoon|the simplest table tool|wpv
spring|fresh water, and new life|nqw
stack|parts that build on each other|tmb
stage|a place to be seen|mbl
stay|a restful stop|qwm
stead|an old word for a settled place|cnw
stem|the part that carries growth|nmq
step|steady progress|mbq
stitch|one small, careful join|vwp
stone|solid and lasting|cnb
tail|a happy, wagging finish|pwn
thorn|a rose's sharp side|nlb
thread|the line that holds things together|mvq
tide|steady movement|qnm
tower|a tall landmark|cb
trace|a fine, careful line|mtl
track|a clear route|bmt
trail|a path worth following|nbw
tree|long, steady growth|nwc
vale|a green valley|nql
vault|the safest room in the building|cbl
view|a wide outlook|mqc
wake|the trail behind a boat|qnm
ward|to look after|cbt
ware|well-made goods|cvm
wash|clean water, and a layer of color|qmn
water|clean, essential, always moving|nqm
wave|movement that spreads|mtn
way|a path and a manner of doing things|mwt
weave|threads working together|nqv
well|a source that keeps giving|cnq
wheel|steady, rolling progress|vbp
wick|an old English word for a village, and a candle's heart|cvn
wild|untamed nature|nbp
wind|natural movement|nqb
wing|lift and freedom|nmq
wood|warm natural material|ncv
work|careful effort|mbt
works|a place where things are made|bvt
worth|lasting value|cwl
wright|an old word for a maker|cvb
yard|an open place to work|vbn
yarn|spun thread, and a good story|pvw
`).map(([w, gloss, moods]) => [w, { gloss, moods }]));

// Words from other languages: word|language|meaning|feelings|industries it suits (group codes, see GROUPS)|theme
export const ROOTS = rows(`
Alba|Italian and Spanish|dawn|qlm|beauty home style care|L
Lucerna|Latin|lamp|lcv|home food|L
Silva|Latin|forest|nqc|nature home beauty build|G
Fons|Latin|spring, source|mcq|care pro food|W
Fides|Latin|trust, faith|clb|pro money|T
Vera|Latin|true|clm|beauty pro care style|T
Ignis|Latin|fire|bt|food tech sport|H
Unda|Latin|wave|mqn|beauty tech travel|W
Nidus|Latin|nest|cqw|home kids property|H
Domus|Latin|house|cl|home property build|H
Hortus|Latin|garden|ncl|nature food|G
Folia|Latin|leaves|nqm|nature beauty words|G
Olea|Latin|olive|nlq|beauty food|G
Vinea|Latin|vineyard|cnl|drink food event|G
Iter|Latin|journey|mt|travel move|D
Celer|Latin|swift|mbt|move tech sport|F
Salus|Latin|health, wellbeing|cq|care|T
Penna|Latin|feather, pen|clv|words|F
Filum|Latin|thread|mlt|style craft|C
Lana|Latin and Italian|wool|qwn|style craft kids|C
Gemma|Latin|jewel, and also a flower bud|lwc|jewel|L
Cura|Latin|care|mqc|care pro clean|T
Petra|Greek|rock|cbn|build property jewel|E
Astra|Latin|stars|bml|tech travel learn|L
Vestis|Latin|clothing|cl|style|C
Tabula|Latin|board, writing tablet|cmt|words learn design|C
Forma|Latin|shape, beauty|mlc|design build sport home|C
Lapis|Latin|stone|lnc|jewel build|E
Fidelis|Latin|faithful|cw|pets pro|T
Amicus|Latin|friend|cw|pets pro|T
Hilaris|Latin|cheerful|pc|kids event|J
Lithos|Greek|stone|cbl|build jewel|E
Anthos|Greek|flower|lnc|nature beauty event|G
Selene|Greek|moon|lqc|beauty jewel care|L
Meli|Greek|honey|wpn|food beauty|J
Kalos|Greek|beautiful, good|lcm|beauty design|J
Kairos|Greek|the right moment|bmc|pro event photo|D
Arete|Greek|excellence|lcb|pro sport learn|T
Metis|Greek|wise counsel|mct|pro learn money|T
Phos|Greek|light|mtl|photo tech|L
Thalassa|Greek|the sea|lnb|travel beauty food|W
Lueur|French|a soft glow|lqm|home beauty photo|L
Rivage|French|shore|lqc|travel beauty|W
Verger|French|orchard|nlv|food nature drink|G
Ficelle|French|string|mpv|craft style food|C
Bijou|French|jewel, something small and lovely|lpv|jewel style beauty|J
Lierre|French|ivy|nqv|nature home|G
Plume|French|feather, pen|lqp|words beauty|F
Ruche|French|beehive|nwv|food craft|G
Sillage|French|the trail a scent leaves behind|lqv|beauty home|L
Mirabelle|French|a small golden plum|lwv|food style kids beauty|J
Levain|French|sourdough starter|mnv|bake|H
Noisette|French|hazelnut|wvl|bake food drink|G
Cerise|French|cherry|pvl|food beauty style|J
Clarté|French|clarity, brightness|lmq|beauty photo pro|L
Atelier Nord|French|north workshop|mlb|design style home craft|C
Filo|Italian|thread|mpq|style craft|C
Forno|Italian|oven|wvb|bake food|H
Bottega|Italian|a small workshop or shop|cvl|style craft home shop|C
Luce|Italian|light|lmq|photo home beauty|L
Fiore|Italian|flower|lnw|nature event beauty|G
Gioia|Italian|joy|lwp|event food kids jewel|J
Ponte|Italian|bridge|cm|pro travel|D
Vela|Italian and Spanish|sail; in Spanish, also a candle|mql|travel home|W
Rondine|Italian|swallow (the bird)|lnv|travel style words|F
Seta|Italian|silk|lqm|style beauty|C
Vetro|Italian|glass|lmb|home design|C
Tela|Italian|cloth, canvas|mvq|style design craft|C
Grano|Italian and Spanish|grain, wheat|wnm|bake food|G
Brio|Italian|liveliness|pbm|sport event food|J
Aria|Italian|air, melody|lqm|music beauty care|S
Ricamo|Italian|embroidery|vlw|craft style|C
Belvedere|Italian|a beautiful view|clv|property travel|D
Sereno|Italian and Spanish|calm, clear sky|qlm|care home travel|S
Brisa|Spanish and Portuguese|breeze|qnp|travel home clean beauty|S
Camino|Spanish|path|wbn|travel move sport drink|D
Faro|Spanish and Italian|lighthouse|mbc|travel pro tech|L
Lino|Italian and Spanish|linen, flax|qnm|style home|C
Huella|Spanish|footprint, pawprint|nwp|pets travel|D
Cobre|Spanish|copper|bvw|food drink home jewel|C
Barro|Spanish|clay|nbv|craft home food|E
Hogar|Spanish|home, hearth|wcn|home property|H
Semilla|Spanish|seed|nwm|nature food learn|G
Cumbre|Spanish|summit|bnc|sport travel pro|D
Rumbo|Spanish|course, direction|bpm|travel pro move|D
Mirador|Spanish|a lookout with a view|clb|property travel photo|D
Canela|Spanish|cinnamon|wvp|bake food|H
Paloma|Spanish|dove|lqw|event beauty style kids|F
Sobremesa|Spanish|the time spent talking at the table after a meal|wvl|food drink event|J
Farol|Portuguese and Spanish|lighthouse in Portuguese, street lamp in Spanish|mvc|home food travel|L
Ninho|Portuguese|nest|wqn|kids home property|H
Lykke|Danish and Norwegian|happiness|wpq|kids home shop event|J
Fjell|Norwegian|mountain|bnm|sport travel|E
Skog|Norwegian and Swedish|forest|nmq|home nature sport|G
Stuga|Swedish|cottage, cabin|wnv|home property travel|H
Lagom|Swedish|just the right amount|mqw|home food pro shop|S
Lund|Danish, Norwegian and Swedish|grove|mcn|home design property|G
Vidde|Norwegian|a wide, open mountain plain|mnb|travel sport photo|E
Klar|German|clear|mtb|pro tech clean care|L
Blatt|German|leaf, or a sheet of paper|mnt|words design nature|G
Faden|German|thread|mvb|style craft|C
Funke|German|spark|pbt|tech design event|L
Wald|German|forest|nbc|nature sport build|G
Komorebi|Japanese|sunlight filtering through leaves|nql|home care photo nature|L
Mori|Japanese|forest|nqm|nature home beauty|G
Hikari|Japanese|light|mbl|photo tech|L
Nami|Japanese|wave|qnp|beauty travel food|W
Tomo|Japanese|friend|wpm|kids pets food|J
Michi|Japanese|path, road|mqw|travel learn|D
Takumi|Japanese|master craftsman|cbm|craft build food|C
Niwa|Japanese|garden|nqm|nature home care|G
Seren|Welsh|star|qlw|jewel beauty kids|L
Awel|Welsh|breeze|qnm|care clean travel|S
Solas|Irish and Scottish Gaelic|light, comfort|qwc|care home photo|L
Anam|Irish and Scottish Gaelic|soul|qlm|care music|S
Aalto|Finnish|wave|mnl|design home music|W
Kivi|Finnish|stone|pmn|jewel craft build|E
Valo|Finnish|light|mtq|photo home tech|L
Koti|Finnish|home|wmp|home property|H
Meri|Finnish|sea|qmn|travel beauty|W
Tuuli|Finnish|wind|mpn|sport travel|F
Nalu|Hawaiian|wave|npb|sport travel|W
Deniz|Turkish|sea|nbm|travel food|W
Safar|Arabic, Hindi and Urdu|journey|mwb|travel move|D
Noor|Arabic and Urdu|light|lqm|jewel beauty photo care|L
Asha|Hindi|hope|wqn|give care learn|G
Nyota|Swahili|star|bpw|kids learn give music|L
Tulia|Swahili|to be calm, settle down|qnw|care|S
Safi|Swahili|clean, pure|mpn|clean beauty|L
Imara|Swahili|strong, firm|bcn|build sport give|T
Stelo|Esperanto|star|mpt|tech kids jewel|L
Lumo|Esperanto|light|mtp|tech photo home|L
Espero|Esperanto|hope|wcm|give learn|G
Nesto|Esperanto|nest|wmp|home kids property|H
`).map(([w, lang, gloss, moods, groups, th]) => ({ w, lang, gloss, moods, groups: groups.split(' '), th }));

// Invented names: root | true source | feelings | theme | industries | names built on it (hand-checked for sound)
export const STEMS = rows(`
lum|Latin lumen, light|mltq|L|home beauty photo tech learn|Lumora Lumenta Lumiva Lumarro
luc|Latin lux, lucis, light|mlq|L|photo beauty home jewel|Lucenta Lucelle Luciva
ver|Latin verus, true|cmt|T|pro money care beauty shop|Verenta Verosa Veriva Verlano
sol|Latin sol, sun|wmn|L|travel beauty food tech home|Solenta Solenne Soliva Solarro
aur|Latin aurum, gold|lc|L|jewel beauty style event|Aurelle Aurenza Auriva Aurosa
viv|Latin vivus, alive|pmw|J|care sport food event kids|Vivora Vivelle Vivaro Vivanto
nov|Latin novus, new|mtb|D|tech pro learn shop money|Novira Noventa Novelle Novaro
ser|Latin serenus, calm|qlm|S|care beauty home travel|Serenova Serelle Seravia Serenta
flor|Latin flos, floris, flower|nlw|G|nature beauty event|Florenza Florelle Floriva Florenta
mel|Latin mel, honey|wnl|J|food beauty kids bake|Mellora Melisse Melora Mellano
cael|Latin caelum, sky|lqm|F|travel jewel tech|Caelora Caelis Caelin
mar|Latin mare, sea|nqb|W|travel beauty food|Marenza Mariva Marenta Marisol
clar|Latin clarus, clear and bright|mct|L|clean pro tech photo care|Clarova Clarenta Clariva Clarion
fid|Latin fides, trust|ct|T|money pro pets|Fidera Fidelle Fidanza
cur|Latin cura, care|mqc|T|care pro shop|Curanta Curello Curavia
alt|Latin altus, high|bmt|D|sport build property tech money|Altora Altenza Altaro
mir|Latin mirari, to wonder|lmp|J|photo kids design event travel|Mirelle Miravo Miranta Mirenza
or|Latin oriri, to rise|mlb|D|tech jewel learn sport|Oriva Orenza Orello
sylv|Latin silva, forest|nlq|G|nature beauty home craft|Sylvara Sylvelle Sylvano
dom|Latin domus, house|cmw|H|property home build|Domenza Domora Domelle
nav|Latin navis, ship|bt|D|move travel tech|Navora Navento Naviro
cant|Latin cantus, song|cvl|S|music event words|Cantora Cantelle Cantiva
lib|Latin liber, book|cmv|T|words learn|Libretta Librelle Librano
tect|Latin tectum, roof|bt|H|build property|Tectora Tectano
cel|Latin celer, swift|bmt|F|move sport tech|Celeriva Celanto
san|Latin sanus, healthy|qmc|T|care clean|Sanara Sanova Sanelle
ferr|Latin ferrum, iron|bc|C|build auto sport|Ferrano Ferrova Ferranta
rot|Latin rota, wheel|bpv|C|auto move|Rotavia Rotiva
mot|Latin motus, movement|bmt|F|auto move sport|Motara Motenza Motivo
gust|Latin gustus, taste|wpb|J|food bake drink|Gustora Gustello Gustiva
pan|Latin panis, bread|wcv|H|bake food|Panella Panoro Panetta
text|Latin textus, woven|cmv|C|style craft|Textora Textiva Textella
kin|Greek kinesis, movement|mbt|F|sport auto|Kinora Kineva Kinesta
chrom|Greek chroma, color|mpt|J|design photo|Chromara Chromelle
son|Latin sonus, sound|mtq|S|music tech|Sonelle Sonaro Sonetta
val|Latin valere, to be strong|bcl|T|sport money pro auto|Valora Valento Valiva
terr|Latin terra, earth|nbq|E|nature home build drink|Terralto Terrenza Terrava
art|Latin ars, artis, art and skill|mlc|C|craft design style|Artessa Artella Artivo
via|Latin via, road|mbt|D|travel move|Viandra Viatore Viarosa
mont|Latin mons, montis, mountain|bnc|E|sport travel drink build|Montelle Montera Montoro
am|Latin amare, to love|lwp|J|event beauty pets give kids|Amorella Amavia Amorosa
sper|Latin sperare, to hope|wcq|G|give learn care|Speranza Spera Sperello
vit|Latin vita, life|mwn|G|care sport food|Vitanova Vitalia Vitelle
equ|Latin aequus, equal and fair|cmt|T|money pro give|Equora Equanta
vin|Latin vinum, wine|clv|G|drink|Vinello Vinora Vinalto
`).map(([s, src, moods, th, g, names]) => ({ s, src, moods, th, groups: g.split(' '), names: names.split(' ') }));

export const ADJ = rows(`
Clear|mt
Even|mq
Plain|mqv
Open|mw
Bright|mpw
Fair|cw
True|cb
Good|cwm
Proper|cvp
Noble|cl
Worthy|c
Gilded|lv
Velvet|lv
Ivory|lc
Silken|lq
Pearl|lq
Opal|l
Midnight|lb
Merry|pvw
Jolly|pv
Plucky|p
Happy|pw
Dapper|pv
Cheeky|p
Peppy|p
Bouncy|p
Curious|pmt
Wild|nb
Mossy|nq
Green|nm
Sunny|npw
Rooted|n
Barefoot|npq
Brave|bw
Bold|b
Iron|bv
Grand|bcl
Mighty|bp
Fearless|b
Quiet|qmc
Slow|qnm
Still|qm
Soft|ql
Gentle|qw
Easy|qmp
Golden|wlv
Honest|wcn
Little|wpv
Kind|wq
Humble|wn
Neighborly|w
Common|cvm
Copper|vwb
Brass|vb
Silver|lcv
Lucky|vpw
Blue|mqv
Red|vbp
Paper|vmq
Wandering|vnp
Second|vm
First|cmb
Daily|wm
Northern|bcn
Steady|cqb
Solid|bc
Tidy|wp
Loud|bp
`).map(([w, moods]) => ({ w, moods }));

// Adjectives that sound right in each trade
export const GROUP_ADJ = Object.fromEntries(rows(`
*|Good Honest True Bright Quiet Open Golden Steady
shop|Good Honest Little True Lucky Kind Curious Proper Wandering Common Golden Velvet Bright Wild Open Quiet
style|True Velvet Quiet Good Silken Midnight Dapper Common Wandering Slow Fair Proper Blue Bold Wild Clear
jewel|Gilded True Little Quiet Midnight Velvet Silver Golden Lucky First Wild Bold Bright Honest
beauty|Soft Kind Quiet Slow Bright Gentle Velvet Golden Honest Pearl Still Clear Wild Bold Merry
care|Quiet Still Slow Kind Gentle Open Bright Good Soft Steady Clear Golden True Wild
sport|Iron Brave Good True Mighty First Northern Wild Fearless Daily Bold Honest Steady Open Golden Clear
drink|Copper Quiet Slow Daily Little Good Honest Lucky Brass Velvet Midnight Wandering Proper Golden Wild Bold Clear Merry
bake|Golden Little Daily Good Honest Slow Proper Happy Humble Copper Sunny Velvet Wild Bold Merry Clear
food|Copper Honest Little Good Golden Humble Wild Common Lucky Slow Neighborly Velvet Bold Merry Quiet Clear
home|Quiet Slow Soft Golden Still Little Velvet Honest Open Paper Copper Clear Wild Bold Merry Lucky
craft|True Honest Slow Proper Little Good Paper Wandering Copper Humble Quiet Merry Wild Bold Velvet Clear
nature|Wild Green Slow Good Mossy Rooted Barefoot Sunny Little Golden Quiet Velvet Bold Merry True Clear
pets|Happy Good Lucky Merry Kind Jolly Little Wandering Dapper Wild True Velvet Quiet Bold Clear
kids|Little Merry Happy Jolly Curious Sunny Kind Bouncy Paper Plucky Wild Good Velvet Quiet Brave Clear
tech|Clear Quiet Bright Open True Even Second First Curious Bold Kind Wild Velvet Steady
design|Paper Bright Clear Curious Bold Quiet Red Blue Good Open Common Velvet Wild Kind Proper
photo|Golden Quiet Still True Silver Soft Open Wandering Paper Midnight Wild Bold Clear Kind Merry
pro|Clear True Open Even Good First Steady Honest Proper Bright Bold Noble Quiet Kind Northern
money|True Clear Even Good Honest Steady First Proper Solid Noble Golden Kind Quiet Northern
property|Open Good First Golden True Honest Bright Proper Blue Quiet Noble Kind Bold Wild Clear
build|True Good Proper Honest Iron Solid First Steady Clear Quiet Noble Copper Wild Kind Northern
clean|Bright Clear Good Happy Honest Fair Sunny Proper Little Tidy Quiet Kind Bold Gentle Velvet Green
auto|Good Honest Iron Midnight Red True Proper Open Lucky Clear Quiet Bold Velvet Kind Golden
travel|Wandering Open Slow Wild Golden Barefoot Northern Blue Curious Good Quiet Bold Velvet Clear True Merry
learn|Bright Curious Good Clear Little Open Brave Kind Quiet True Wild Golden Merry Proper
event|Golden Merry Velvet Good Happy Gilded Midnight Little Lucky Wild Quiet Bold Clear True
move|True Good First Open Steady Northern Honest Clear Quiet Bold Kind Red Wild Lucky
music|Velvet Midnight Golden Quiet Blue Loud Red Open Lucky Wild Clear Bold Merry Silver Kind
words|Quiet Paper Curious Slow Velvet Midnight Good Common Second Wandering Little Clear True Bold Wild Merry
give|Open Kind Good Common Neighborly Golden Bright Brave Clear Quiet True Wild Steady
`).map(([g, l]) => [g, l.split(' ')]));

export const SURNAMES = 'Hollis Marlow Whitlock Ellery Hale Thorne Calloway Winslow Ashby Sutton Langley Aldridge Beckett Harlan Tate Merritt Holloway Pembroke Everett Garrick Lockwood Tilden Vance Caldwell Fenwick Ames Barlow Dunmore Haddon Lowell Penrose Alcott Briggs Corwin Dalton Emery Foxley Greer Hawthorn Ives Jarrett Kendrick Larkin Mabry Nash Oakes Prescott Quimby Radley Selby Thatcher Underhill Verity Wilder Yardley Abbott'.split(' ');
export const STREETS = {
  '*': ['Mill Lane', 'Orchard Row', 'Harbor Street', 'Market Row', 'Lantern Street', 'Ferry Road', 'Bell Yard', 'Garden Row', 'Station House', 'Canal Street House', 'River Row', 'High Meadow', 'Cedar Court', 'North Quay', 'Third Street', 'Chapel Row', 'Corner House', 'Ivy Lane', 'Kings Yard', 'Willow Court', 'Upper Mill', 'Old Orchard', 'Juniper Lane', 'Easterly', 'Penny Lane House', 'Quarry Road', 'Zinnia Lane', 'Vine Street House', 'Dockside', 'Union Row', 'Apple Yard', 'Long Meadow', 'Foxglove Lane', 'Sycamore Street'].filter(x => !/House$/.test(x) || x === 'Station House' || x === 'Corner House'),
  style: ['Weaver Lane', 'Mercer Row', 'Tailor Yard'], craft: ['Kiln Lane', 'Weaver Lane', 'Potter Row'], build: ['Foundry Lane', 'Quarry Road', 'Mason Row'], food: ['Market Row', 'Kitchen Lane', 'Smokehouse Lane'], bake: ['Miller Row', 'Oven Lane'], drink: ['Cooper Lane', 'Cellar Row', 'Dockside'], words: ['Printer Row', 'Library Lane'], money: ['Exchange Row', 'Bank Lane'], move: ['Dockside', 'North Quay', 'Ferry Road'],
};

// What the visitor's own words suggest: concept -> images from LEX
export const CONCEPTS = rows(`
fast quick speed express rapid instant swift sameday|swift tern arrow comet hare falcon relay
calm relax relaxing peaceful quiet mindful slow gentle soothing evening night sleep bedtime|dusk heron cove lotus willow drift vesper dove
natural organic eco sustainable green plant botanical vegan earth ethical recycled|fern moss clover sorrel meadow willow juniper yarrow
luxury premium highend elegant fine refined exclusive bespoke|sable velvet opal ivory onyx silk vesper laurel
handmade handcrafted artisan craft custom homemade small batch|loom kiln anvil thimble spindle needle apron
family kids children baby mom parent|nest acorn robin sapling otter button
local neighborhood community town|hearth lantern orchard harbor robin bell
trust reliable honest safe secure protection|anchor oak keel true harbor beacon
clever smart data analytics insight ai automation intelligent|prism signal lumen vector owl compass
creative art design color colour|canvas prism magpie indigo quill fable
adventure travel outdoor explore hiking wild camping|cairn yonder compass summit canyon kestrel
warm cozy comfort comforting winter|ember hearth honey lantern kindle cinnamon
fresh clean new|dew mint linen lemon brook dawn
strong strength power tough durable|granite iron oak bison steel anvil
vintage retro antique secondhand thrift classic|penny brass velvet magpie fable copper
sea ocean beach coast coastal surf water marine|tide cove gull coral harbor sail tern
mountain hill alpine|summit ridge cairn granite mesa
sun sunny summer light glow bright|dawn lumen marigold glade amber beacon
fun happy joy playful party colorful|lark otter whistle bumble poppy pickle
growth grow startup coach coaching|acorn seed sapling trellis spark lodestar
wood wooden woodworking timber|walnut cedar rosewood timber birch
spice spicy flavor herbs|saffron ginger pepper sorrel nutmeg
`).map(([k, v]) => ({ keys: new Set(k.split(' ')), words: v.split(' ') }));

export const THEME_TAGS = {
  L: ['Made for the light.', 'Brighter from the start.', 'A little more light in the day.'],
  W: ['Goes with the flow, never off course.', 'Clear as water.', 'A steady current.'],
  E: ['Built on solid ground.', 'Down to earth, done well.', 'Made to last.'],
  F: ['Light on its feet.', 'Quick, sure and on its way.', 'Ready when you are.'],
  H: ['Warm from the first hello.', 'Where the warmth starts.', 'Come in, stay a while.'],
  C: ['Made with care, by hand and by habit.', 'Good work shows.', 'The detail is the point.'],
  D: ['Know the way forward.', 'Good direction changes everything.', 'From here to there.'],
  G: ['Good things grow here.', 'Give it time, watch it grow.', 'Grown with care.'],
  S: ['Take a breath.', 'Quietly excellent.', 'Less noise, more good.'],
  J: ['A small, good thing.', 'Bring a little joy.', 'Life is better with a smile.'],
  T: ['A name you can count on.', 'We do what we say.', 'Steady hands, honest work.'],
};

// Well-known brands (letters only). A result is dropped when it matches one, and an invented name is dropped when it is one letter away.
export const BRANDS = new Set(`harborfreight brookfield evernest wrenkitchen wrenkitchens silverlake sailpoint springboard northstar anchorbrewing foxracing foxsports arrowelectronics slatemagazine quillbot beaconhealth summitracing pilottravel northsails paperlesspost goodfood firsthome ironmountain goldenhour harborfreightco swiftlogistics swifttransport swifttransportation ridgewallet robinbooks oliveandjune cloverfield camplify cargonaut airstream birdhouse lighthouse stonebridge redwood bluestone hazelden woodcraft wolfgang hawkeye bluebell springfield lockheed blackwell birchwood stillwell cairnfield fernwood oakley amazon apple google microsoft facebook meta instagram tiktok twitter youtube netflix spotify uber lyft airbnb tesla nike adidas puma reebok converse vans gucci prada chanel dior hermes versace armani fendi valentino zara uniqlo mango gap levis wrangler samsung sony nokia intel nvidia oracle adobe salesforce shopify etsy ebay walmart target costco ikea wayfair westelm crateandbarrel starbucks dunkin costa peets lavazza nespresso nescafe illy bluebottle stumptown intelligentsia cocacola pepsi fanta sprite redbull monster heineken corona guinness budweiser carlsberg patagonia northface columbia marmot arcteryx salomon merrell timberland yeti stanley hydroflask thule osprey rei canon nikon kodak fujifilm polaroid leica gopro disney pixar marvel lego mattel hasbro nintendo playstation xbox sega visa mastercard paypal stripe square klarna affirm chime revolut monzo wise venmo coinbase robinhood fidelity vanguard schwab amica allstate geico progressive aetna cigna humana kaiser ford toyota honda nissan mazda subaru kia hyundai bmw audi mercedes volvo saab porsche ferrari lamborghini maserati bentley jaguar rover jeep dodge fedex ups dhl maersk boeing airbus delta united emirates lufthansa hilton marriott hyatt sheraton westin expedia kayak trivago rolex omega cartier tiffany pandora swarovski kay zales mejuri sephora ulta loreal maybelline revlon clinique lancome olay nivea dove aveda aesop glossier lush kiehls cerave cetaphil neutrogena garnier pantene loccitane yankee diptyque jomalone byredo lelabo boyandbear headspace calm peloton fitbit garmin strava lululemon alo athleta gymshark underarmour hoka brooks asics saucony oncloud zoom slack notion asana trello figma canva miro airtable zapier atlassian jira github gitlab dropbox box evernote linear vercel netlify railway render heroku twilio sendgrid mailchimp klaviyo hubspot marketo zendesk intercom drift front loom calendly docusign quickbooks xero freshbooks mint nubank wellsfargo chase citi barclays hsbc lloyds santander discover amex bestbuy lowes homedepot dyson bosch siemens philips panasonic lg whirlpool miele smeg kitchenaid lecreuset staub lodge zwilling oxo tupperware pyrex corelle wedgwood villeroy rosenthal alessi hay muji vitra knoll eames kindle echo alexa siri nest ring sonos bose jbl beats sennheiser fender gibson yamaha steinway roland korg moleskine montblanc parker bic crayola sharpie penguin randomhouse harpercollins scholastic macmillan hachette bloomsbury wix squarespace godaddy wordpress webflow framer nestle danone kraft heinz kellogg kelloggs unilever mars hershey cadbury lindt godiva ferrero nutella toblerone oreo ritz pringles lays doritos chobani oikos fage kfc mcdonalds burgerking wendys subway dominos pizzahut chipotle panera shakeshack sweetgreen tacobell popeyes krispykreme tatte levain magnolia purina pedigree whiskas chewy petco petsmart barkbox royalcanin iams rover wag volkswagen skoda seat renault peugeot citroen fiat lancia michelin goodyear pirelli bridgestone castrol mobil shell exxon chevron texaco oxfam unicef greenpeace verizon comcast tmobile vodafone orange telstra optus lumen meraki cisco dell lenovo asus acer canva palantir snowflake databricks datadog splunk okta cloudflare mulberry burberry barbour hollister abercrombie anthropologie freepeople madewell everlane reformation allbirds warbyparker casper purple saatva tempur sealy serta brooklinen parachute boll saje doterra youngliving bareminerals fenty nars mac tarte tartelette benefit clarins sisley caudalie nuxe vichy avene bioderma lumene nivea weleda drhauschka burtsbees tomsofmaine seventhgeneration method mrsmeyers ecover tide gain persil ariel lysol clorox windex swiffer verra veritas vero vera verabradley solana solaris solara luna stella lunar aurora nova nuvo nuvola zara zalando asos boohoo shein temu wish alibaba jd flipkart myntra nykaa zomato swiggy ola oyo rappi mercadolibre magalu natura avon oriflame marykay amway herbalife vela velo velux volvic evian perrier fiji voss dasani aquafina smartwater lacroix sanpellegrino arbor novo novartis pfizer moderna merck bayer roche sanofi curel cure cura altria alta altra avanti avis hertz enterprise sixt budget kinetic kinder kin nivia vivint viva vivo oppo xiaomi huawei honor realme oneplus motorola htc loreta loreal florence serena serene melitta marvis marlboro camel winston chloe celine loewe balenciaga givenchy moncler canadagoose hermes coach katespade fossil timex casio seiko citizen swatch tissot longines breitling omega bulova movado sage sagebooks clover toast flint ironclad anthropic claude opus openai chatgpt gemini copilot perplexity midjourney ember emberton bumble tinder hinge grindr match badoo pandora tidal deezer soundcloud bandcamp audible kobo wattpad medium substack reddit pinterest snapchat whatsapp telegram discord twitch vimeo dailymotion hulu paramount peacock showtime starz roku plex swiffer sherwinwilliams behr valspar farrowandball benjaminmoore birkenstock crocs drmartens clarks geox camper ecco keen teva chaco sorel ugg toms bearpaw riverisland topshop primark next marksandspencer johnlewis selfridges harrods harveynichols waitrose sainsburys tesco asda morrisons aldi lidl ocado deliveroo justeat gorillas getir curology hims hers ro lemonade root oscar bright brightline tandem tern orchard compass redfin zillow trulia opendoor remax century kellerwilliams sothebys knightfrank savills foxtons pinetree birchbox ipsy fabfitfun hellofresh blueapron gousto homechef freshly factor misfits thrive honest honestcompany bonobos bucketlist prism vector datavant pilot gusto rippling brex ramp mercury carta plaid sandbox atlas cardinalhealth cardinal falcon eagle dove silk velveeta halfords kwikfit copperbottom ivorysoap ivory saltandstraw voluspa nestfragrances boysmells otherland homesick capriblue bathandbodyworks redwing filson carhartt dickies wolverine caterpillar cat johndeere kubota stihl husqvarna makita dewalt milwaukee ryobi hilti marlin vitol vitali vital elior elara novella novelis merrill truist fidelis sonder vacasa vrbo larq kestrel hawke pelican marella corsair cobalt indigo jetblue spirit frontier allegiant ryanair easyjet wizz finch lark bluebird redfin whitepages bluetooth firefox chrome safari opera brave edge brightcove brightstar goldman goldmansachs morganstanley jpmorgan blackrock blackstone rothschild lazard evercore moelis greenhill northerntrust northwestern statefarm stateauto steelcase hermanmiller silverado gilead allergan`.split(/\s+/));

// Never shown. Checked across joins; see engine.
export const RUDE = 'anal anus arse ass bitch boob bugger bum butt clit cock coon crap cum cunt damn dick dildo dyke fag fart fuck gook hell hoe homo horny jap jerk jizz kike kill lust milf moron muff nazi negro nig nude paki pansy pecker pee penis perv piss poo poop porn prick pube puke puta pussy queer rape rapist rectum retard satan scat scum semen sex shag shit slag slave slut smut snot spic spunk suck tard teat tit titty turd twat urin vag vomit vulva wank weed whore'.split(' ');
export const RUDE_COINED = 'puta merda merde culo caca mierda coño cazz figa fica polla pedo sida mona cona pinto kuso baka loco burro feo malo mort morbo tumor pus acne ulcer lice'.split(' ');
