import { icons as circleFlags } from '@iconify-json/circle-flags';
import { icons as flatColorIcons } from '@iconify-json/flat-color-icons';
import { icons as simpleIcons } from '@iconify-json/simple-icons';
import studiocmsUi from '@studiocms/ui';

/** Creates the StudioCMS UI integration configured for tests. */
export const TestStudioCmsUiInstance = () =>
	studiocmsUi({
		noInjectCSS: true,
		icons: {
			flatcoloricons: flatColorIcons,
			simpleicons: simpleIcons,
			'lang-flags': circleFlags,
		},
	});
