import type { ConfirmRequest, GdsConfirmApi } from './FeedbackRuntime.client';

export function typedTargetContract(api: GdsConfirmApi, stored: ConfirmRequest, typed: boolean) {
  void api.confirm(stored);
  void api.confirm({ title: 't', message: 'm' });
  void api.confirm({ title: 't', message: 'm', requireTypedTarget: true, targetName: 'n' });
  void api.confirm({ title: 't', message: 'm', requireTypedTarget: typed });
  void api.confirmAction({ title: 't', message: 'm', payload: 1, requireTypedTarget: true, targetName: 'n', execute: (value) => { value.toFixed(); } });
  void api.confirmAction({ title: 't', message: 'm', payload: 1 }).then((result) => result.payload?.toFixed());
  void api.confirmDestructive({ title: 't', message: 'm', targetName: 'n', requireTypedTarget: true });
  // @ts-expect-error a typed target needs a name
  void api.confirm({ title: 't', message: 'm', requireTypedTarget: true });
  // @ts-expect-error a typed target needs a name
  void api.confirmAction({ title: 't', message: 'm', payload: 1, requireTypedTarget: true });
  // @ts-expect-error unknown properties stay rejected
  void api.confirm({ title: 't', message: 'm', unknown: 1 });
}
