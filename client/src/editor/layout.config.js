/*
 * Editor layout. This is the only file you need to edit to move things around
 * on the editor page (pages/Editor.jsx reads it).
 *
 * PARTS you can place:
 *   'files'    the file list
 *   'code'     the code editor with its tabs
 *   'preview'  the live preview and console
 *   'side'     the panel that opens for AI, Versions, Review and Element
 *              (it only shows while one of those is open)
 *
 * ZONES (the page is split into these areas):
 *
 *        +------------------------------------------+
 *        |  left  |        center        |  right   |
 *        |        |                      |          |
 *        +------------------------------------------+
 *        |                  bottom                  |
 *        +------------------------------------------+
 *
 * To move a part, take its name out of one zone's `items` and put it in another.
 * Order inside `items` is the order on screen. A part must appear exactly once.
 *
 * Per zone:
 *   items      parts shown in this zone, in order
 *   direction  'horizontal' = side by side, 'vertical' = stacked
 *   size       starting size, percent of the page ('26') or pixels ('260px')
 *   min / max  smallest and largest the user can drag it to
 *   withSide   (optional) size to use instead while the side panel is open in this zone,
 *              so AI and the others are not squeezed into a narrow zone
 *
 * Examples
 *   AI/side panel on the left:   left.items = ['files', 'side']   right.items = []
 *   Preview underneath the code: center.direction = 'vertical'
 *   Preview in its own bottom bar: center.items = ['code'], bottom.items = ['preview']
 */
export const ZONES = {
  left: { items: ['files'], direction: 'vertical', size: '15', min: '140px', max: '35', withSide: { size: '26', min: '260px', max: '50' } },
  center: { items: ['code', 'preview'], direction: 'horizontal', min: '30' }, // no size: it takes the space left over
  right: { items: ['side'], direction: 'vertical', size: '26', min: '260px', max: '50' },
  bottom: { items: ['side'], direction: 'horizontal', size: '40', min: '20', max: '70' },
};

/*
 * Starting size of a part that comes after the first one in a zone it shares
 * (percent of that zone). The first part takes whatever is left.
 */
export const PART_SIZE = { files: '25', code: '55', preview: '45', side: '40' };
export const PART_MIN = '20';

/*
 * Top bar buttons. Each line is ['id', 'Name shown', 'Icon'].
 *   - Order:   move the lines up or down.
 *   - Remove:  delete a line (delete them all for an empty toolbar).
 *   - Rename:  change the text in the middle, e.g. ['ai', 'Ask AI'].
 *   - Icon:    (optional) add a third item, e.g. ['share', 'Send it', 'Send'].
 *              Use 'none' for no icon. Leave it out to keep the default icon.
 *              Icons you can name are listed in editor/toolbarIcons.js
 *              (Share2, Send, Link2, Upload, Sun, Moon, Palette, Download, Save, Sparkles, Bot ...).
 *
 * Ids you can use:
 *   files, preview, wrap, minimap, ai, versions, review
 *       -> text buttons (no icon unless you add one)
 *   format, share
 *       -> text buttons with an icon (change or remove it with the third item)
 *   download, theme
 *       -> icon buttons: the name is the tooltip; set the icon to 'none' to show the name as text instead
 *   fontSize
 *       -> the size list; the name is its tooltip
 *   layout
 *       -> two fixed icon buttons; only order and removal apply
 */
export const TOOLBAR = [
  ['files', 'Files'],
  ['preview', 'Preview'],
  ['layout', 'Layout'],
  ['format', 'Format'],
  ['fontSize', 'Font size'],
  ['wrap', 'Wrap'],
  ['minimap', 'Minimap'],
  ['ai', 'AI'],
  ['versions', 'Versions'],
  ['review', 'Review'],
  ['download', 'Download as ZIP'],
  ['share', 'Share', 'Share2'],
  ['theme', 'Theme'],
];

/* Which edge of the page the bar (back button, project name, toolbar) sits on: 'top' or 'bottom'. */
export const BAR_EDGE = 'top';

/* Where the toolbar buttons sit inside the bar: 'left', 'center' or 'right'. */
export const TOOLBAR_SIDE = 'right';

/* Where the project name and save status sit inside the bar: 'left', 'center', 'right', or 'hidden'. */
export const TITLE_SIDE = 'left';
