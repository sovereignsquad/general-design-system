const FLOW_ONLY = 'address,article,aside,blockquote,details,dialog,div,dl,fieldset,figure,footer,form,h1,h2,h3,h4,h5,h6,header,hr,main,nav,ol,p,pre,section,table,ul';
const INTERACTIVE = 'a[href],button,input:not([type="hidden"]),select,textarea,details,label';
const PHRASING_HOSTS = 'label,p,h1,h2,h3,h4,h5,h6';

/** Returns the HTML content-model violations under `root`; empty when the markup is valid. */
export function findHtmlNestingViolations(root: ParentNode): string[] {
  const violations: string[] = [];
  root.querySelectorAll(PHRASING_HOSTS).forEach((host) => {
    const tag = host.tagName.toLowerCase();
    host.querySelectorAll(FLOW_ONLY).forEach((child) => violations.push(`<${child.tagName.toLowerCase()}> inside <${tag}>`));
    if (tag !== 'label') return;
    const control = (host as HTMLLabelElement).control;
    host.querySelectorAll(INTERACTIVE).forEach((child) => {
      if (child !== control) violations.push(`interactive <${child.tagName.toLowerCase()}> inside <label>`);
    });
  });
  return violations;
}
