// Everything the field device can show. Text and images come from Glen's portfolio (read from Framer on 27 December 2026).
// Add a record here, then point an `inspect` empty in Blender at its id.
import { SITE } from './site.js'
const img = (name, w, h, caption, alt) => ({ src: `archive/${name}.webp`, w, h, caption, alt: alt || caption })

export const LINKS = { portfolio: `${SITE}/landing-page`, instagram: 'https://www.instagram.com/xunodesign/', linkedin: 'https://sg.linkedin.com/in/glen-ang-6a7461455' }

export const RECORDS = {
  'sui-generis-2': {
    title: 'Sui Generis II', subtitle: 'An Architecture of Becoming', year: '2026', kind: 'M.Arch Thesis Part 1', cover: 'sg2-cover', url: `${SITE}/architecture/sui-generis-2`,
    facts: [['Context', 'M.Arch Thesis Part 1 (Research) · NUS · Studio Federico Ruberto · 2026'], ['Site', 'Singapore'], ['Built with', 'VS Code, Blender, Houdini, Rhino, Grasshopper, QGIS, Photoshop, Illustrator'], ['Physical models', 'Laser Cutting, 3D Printing (Plastic and Clay), Analogue Methods']],
    lead: img('sg2-elevation', 1024, 1024, 'Fragment Elevation Textures of Intervention', 'Eroded, layered facade growing from an older tiled wall, with moss on its ledges'),
    body: [
      { p: 'What is the purpose of a form in a city that has perfected the art of control? Why is one form preserved while another is demolished, replaced or rendered obsolete? In Singapore, architectural and urban forms are often designed and selected according to the demands of efficiency, cleanliness and productivity.' },
      { p: 'Part 1 of this thesis investigates the possibility of an architecture that is sui generis, with an identity that remains open to transformation through time, use and encounter. In Singapore’s highly managed urban and ecological landscape, the thesis asks whether sustainability should still be measured by ideal efficiency. It proposes an ethical sufficiency that makes room for ageing, decay, impermanence and non-human agency in the life of architectural form.' },
      { images: [img('sg2-drawing', 1024, 632, 'Exploring Architectural Scale Intervention', 'Drawing of the intervention growing from the side of an existing building')] },
      { h: 'Non-Standard Form and Adaptive Reuse', p: 'These intricate alterations create small pockets and spaces that can support biodiversity as a form weathers and ages. This way of thinking about ornament opens up possibilities for recursive adaptive reuse. Each intervention can build on what has aged, weathered or taken root, allowing a structure to change without repeatedly returning it to a pristine state.' },
      { images: [img('sg2-form', 1024, 964, 'Exploration of Non-Standard Form, Weathering as Ornament and Recursive Adaptive Reuse', 'Board of diagrams on recursive adaptive reuse')] },
      { id: 'materials', h: 'Material Tests and Studies', p: 'Alongside the other research strands, the material studies examined Singapore’s local waste streams as sources of architectural materials. The focus was on a dusty, porous materiality and its capacity to change over time. Could weathering and decay create pockets where plants or wildlife might find a foothold?' },
      { images: [img('sg2-material-1', 1024, 683, 'Lives of Matter: An Experimental Material Handbook', 'Rows of cast material blocks and dishes of raw waste material on a table'), img('sg2-material-2', 683, 1024, 'Material Tests and Studies', 'Close view of a rough cast tile and porous blocks'), img('sg2-material-3', 1024, 683, 'Material Tests and Studies', 'Cast blocks with specimen labels'), img('sg2-material-4', 683, 1024, 'Material Tests and Studies', 'Physical model joining timber, clay print and a found frame')] },
      { p: 'A series of blocks, tiles and assemblies was produced through casting, moulding and additive manufacturing, including clay and biomaterial printing. Exposure to water and outdoor conditions allowed comparisons of durability and rates of decay, alongside an exploration of how different materials might support biodiversity.' },
      { h: 'Mapping Dormant Sites', p: 'A mapping study identified dormant sites across Singapore where buildings still stand after their original programmes and uses have ended. These buildings sit in a state of architectural limbo and tend to face one of two outcomes.' },
      { images: [img('sg2-mapping', 2048, 1445, 'Mapping of Dormant Sites, Lease Life and Ecology', 'Map of Singapore marking dormant buildings and lease life')] }
    ]
  },
  'sui-generis-1': {
    title: 'Sui Generis I', subtitle: 'Reconciliation of the Human & Non-Human', year: '2023', kind: 'B.Arch Design 5', cover: 'sg1-axo', url: `${SITE}/architecture/sui-generis-1`,
    facts: [['Context', 'B.Arch Design 5 · NUS · Studio Federico Ruberto · 2023'], ['Site', 'Tanjong Pagar Plaza HDB, Singapore'], ['Recognitions', '12th Asian Contest of Architectural Rookie’s Award (ACARA) Top 6 Entry. Nominated for AkiVAL’24']],
    lead: img('sg1-axo', 1024, 1024, 'Fragment Axonometric of Intervention', 'Pale, porous structure with people on its terraces'),
    body: [{ p: 'The project critiques the current way of life in the Anthropocene, questioning the capitalistic and human-oriented lifestyle we are so familiar with and speculating on a possible alternative. The proposal negotiates between ecology, social relations and built typology to give rise to a hybrid infrastructure that augments the area of Tanjong Pagar.' }, { images: [img('sg1-banner', 1024, 370, 'Sui Generis I', 'Porous stone-like structures around the base of a housing block')] }, { p: 'It creates opportunities for people to reconnect within the existing urban fabric and treats decay as a condition for regeneration, allowing new atmospheres and forms of collective life to emerge over time.' }]
  },
  symbiont: {
    title: 'Symbiont', subtitle: 'Towards an Eco-Centric Architecture', year: '2024', kind: 'B.Arch Design 6', cover: 'symbiont-axo', url: `${SITE}/architecture/symbiont`,
    facts: [['Context', 'B.Arch Design 6 · NUS · Studio Chin Kean Kok · 2024'], ['Site', 'Marina Barrage, Singapore'], ['Recognitions', 'Nominated for Best Design 6 Project Award. Nominated for AkiVAL’24']],
    lead: img('symbiont-axo', 1024, 1024, 'Axonometric of Intervention', 'Coral-like cellular building at the water’s edge'),
    body: [{ p: 'Symbiont investigates an ecocentric typology that functions for both humans and nature, learning from stony coral as a basis for symbiotic and biomimetic design. Located within the biodiverse environment of Marina Barrage, a hybrid structure moves between the man-made and the natural, weaving itself into the larger context.' }, { images: [img('symbiont-section', 1024, 351, 'Symbiont', 'Long section through the cellular structure')] }, { p: 'It gives a home to a variety of human and non-human life, exploring the ecological potential of spaces in between towards a more ecocentric mode of living.' }]
  },
  'eco-logic': {
    title: 'Eco-Logic', subtitle: 'Designing for Avian Movement Through Search Based Systems', year: '2026', kind: 'M.Arch Options Studio', cover: 'ecologic', url: `${SITE}/architecture/eco-logic`,
    facts: [['Context', 'M.Arch Options Studio · NUS · Studio Pieter Herthogs · 2026'], ['Site', 'Singapore'], ['Recognitions', 'Nominated for AkiVAL’26']],
    lead: img('ecologic', 1024, 1024, 'Avians & Humans within Urban Environment', 'Street scene with parakeets, vehicles and people outlined and labelled'),
    body: [{ p: 'ECOLOGIC is an ecological urban search system that reframes how designers approach site analysis and design development. The project introduces a data-driven process that links urban conditions, ecological performance and design strategies into a unified framework.' }, { p: 'ECOLOGIC proposes a shift from anthropocentric design practices towards a more ecocentric approach, embedding ecological considerations into decision-making and enabling designers to systematically explore new possibilities for urban biodiversity.' }]
  },
  'shifting-zephyrs': {
    title: 'Shifting Zephyrs', subtitle: 'A Wind Driven Aggregative Intervention', year: '2023', kind: 'B.Arch Design 4', cover: 'zephyrs', url: `${SITE}/architecture/shifting-zephyrs`,
    facts: [['Context', 'B.Arch Design 4 · NUS · Studio Victor Lee · 2023 · Group Project with Emma Yeo'], ['Site', 'Rainbow Centre Special Needs School, Singapore'], ['Recognitions', 'Nominated for AkiVAL’23']],
    lead: img('zephyrs', 1024, 1024, 'Shifting Zephyrs', 'Axonometric of the school with funnel-like prototypes in its courtyard'),
    body: [{ p: 'Shifting Zephyrs is a wind-driven intervention at the Rainbow Centre Special Needs School. The design aims to improve ventilation and airflow within the school in response to human comfort levels, through the aggregation of a variety of prototypes.' }, { p: 'Learning from natural systems such as termite mounds and prairie dog burrows, a funnel form was developed to explore how wind can shape the design of façades and spaces.' }]
  },
  'electric-ecotones': {
    title: 'Electric Ecotones', subtitle: 'Reconciliation with Nature Under the Powerlines', year: '2024', kind: 'MSC 1, TU Delft', cover: 'ecotones-axo', url: `${SITE}/architecture/electric-ecotones`,
    facts: [['Context', 'MSC 1 · TU Delft (Exchange) · Studio Borders & Territories · 2024'], ['Site', 'Rilland & Zandvliet Interconnector Zone, Netherlands & Belgium']],
    lead: img('ecotones-axo', 1002, 1024, 'Fragment Worm’s Eye View of Intervention', 'Worm’s eye drawing of rammed-earth rooms on a black ground'),
    body: [{ p: '“Electric Ecotones: Reconciliation with Nature Beneath the Powerlines” reimagines the often-overlooked spaces beneath power lines as reservoirs of ecological potential.' }, { images: [img('ecotones-view', 1024, 419, 'Electric Ecotones', 'Drawing of people tending plants and hives beneath a pylon')] }, { p: 'The project serves as a prototype for similar underutilised zones within energy corridors. It considers how the margins of infrastructure can evolve into productive landscapes, bringing human activity and ecology together.' }]
  },
  'heartland-soho': {
    title: 'Heartland SOHO', subtitle: 'A Tropical Heartland-Office Complex', year: '2023', kind: 'Competition', cover: 'soho', url: `${SITE}/architecture/heartland-soho`,
    facts: [['Context', 'International Building Design Competition (IBDC) · 2023'], ['Group members', 'Zikry Nasrullah, Jordan Yeo, Sean Lim'], ['Site', 'Bukit Batok, Singapore'], ['Recognitions', '2nd Runner-Up']],
    lead: img('soho', 1024, 1024, 'Internal Courtyard View', 'Planted timber courtyard of stacked office modules'),
    body: [{ p: 'Heartland SOHO explores an alternative to the mono-functional office tower, responding to the changing patterns of work that emerged during the COVID-19 pandemic. Located in Bukit Batok, the project brings workplaces closer to homes and reimagines the office as an inclusive, mixed-use environment connected to the surrounding heartland.' }]
  },
  'unveiling-heterotopia': {
    title: '(Un)veiling Heterotopia', subtitle: 'In Search of (Dis)Comfort', year: '2022', kind: 'B.Arch Design 3', cover: 'heterotopia', url: `${SITE}/architecture/unveiling-heterotopia`,
    facts: [['Context', 'B.Arch Design 3 · NUS · Studio Jerome Ng · 2022'], ['Site', 'Tiong Bahru, Singapore'], ['Recognitions', 'Nominated for AkiVAL’23']],
    lead: img('heterotopia', 1024, 1024, 'Fragment Axonometric of Intervention', 'Cutaway drawing of stacked, irregular homes with people inside'),
    body: [{ p: '(Un)veiling Heterotopia critiques conventional ways of living and conceiving space through standardised notions of comfort. By exploring the aggregation of smaller parts into a larger whole and reintroducing “discomfort” into everyday spaces, the project allows new typologies to emerge.' }]
  }
}

// `list` shows projects. `body` shows text. `soon` is an honest note for work that is not ready yet.
// The first works shown on the overview page. Change the ids or their order here.
export const MAIN = Object.keys(RECORDS).slice(0, 4)

export const CATEGORIES = {
  architecture: { title: 'Architecture', intro: 'National University of Singapore (NUS) studio projects, competition entries and independent research on form, space and ecology.', list: Object.keys(RECORDS), url: `${SITE}/architecture`, action: 'Full Catalogue' },
  artworks: { title: 'Artworks', url: `${SITE}/art`, action: 'Open Artworks', intro: 'Personal 3D and 2D mixed media artworks, from renders, films and sculptures to drawings and software exploration.', soon: 'This collection is being prepared.' },
  photography: { title: 'Photography', url: `${SITE}/photography`, action: 'Open Photography', intro: 'Observations of coast, root and weather.', soon: 'The series is being selected. The prints on the boards are stand-ins for now.' },
  xuno: { title: 'XUNO', intro: 'An independent creative brand for the home.', body: [{ p: 'Through XUNO, my independent creative brand, I design and prototype objects for the home. I share how they take shape through short films and social media, bringing digital fabrication, creative direction and digital marketing into the same practice.' }, { p: 'Making is central to my process. I use 3D printing, laser cutting and hands-on methods to turn digital ideas into physical prototypes.' }], soon: 'Photographs and films of the objects are on their way.', url: LINKS.instagram, action: 'XUNO on Instagram' },
  about: { title: 'About', url: `${SITE}/about`, action: 'Open About', intro: 'Glen Ang', body: [{ p: 'Hi, I’m Glen Ang, a multidisciplinary designer and creative based in Singapore. My background in Architecture and the Arts shapes how I work across digital and analogue mediums. My work explores how form and space shape our relationship with nature, from what we choose to conserve to how we design spaces that make room for other forms of life.' }, { p: 'Making is central to my process. I use 3D printing, laser cutting and hands-on methods to turn digital ideas into physical prototypes. I also build digital worlds, using computational methods to generate forms and develop them into scenes, renders and films. Along the way, I explore AI-assisted tools and ways to streamline repetitive steps so I can spend more time testing and refining ideas.' }, { p: 'I’m currently completing my Master of Architecture at the National University of Singapore (NUS). I’m moving towards creative technology because I want interaction to become part of how I design my work. I’m interested in bringing physical objects and digital worlds together in experiences that people can explore and shape through their movement, touch or choices.' }], facts: [['Based in', 'Singapore'], ['Education', 'Master of Architecture · NUS'], ['Independent practice', 'XUNO']], links: [['Instagram', LINKS.instagram], ['LinkedIn', LINKS.linkedin]] }
}
