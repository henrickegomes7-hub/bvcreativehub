import { apiClient } from '../services/apiClient';

function base64UrlToUint8Array(value:string):Uint8Array<ArrayBuffer> {
  const base64=value.replace(/-/g,'+').replace(/_/g,'/');
  const padding='='.repeat((4-base64.length%4)%4);
  const binary=window.atob(base64+padding);
  const bytes=new Uint8Array(binary.length);
  for(let index=0;index<binary.length;index++) bytes[index]=binary.charCodeAt(index);
  return bytes;
}

export function pushNotificationsSupported():boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function getCurrentPushSubscription():Promise<PushSubscription|null> {
  if(!pushNotificationsSupported()) return null;
  const registration=await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function enablePushNotifications():Promise<'enabled'|'denied'|'unsupported'> {
  if(!pushNotificationsSupported()) return 'unsupported';
  const permission=await Notification.requestPermission();
  if(permission!=='granted') return 'denied';
  await navigator.serviceWorker.register('/sw.js');
  const registration=await navigator.serviceWorker.ready;
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription){
    const {publicKey}=await apiClient.getPushPublicKey();
    if(!publicKey) throw new Error('As notificações push ainda não foram configuradas no servidor.');
    subscription=await registration.pushManager.subscribe({
      userVisibleOnly:true,
      applicationServerKey:base64UrlToUint8Array(publicKey),
    });
  }
  await apiClient.subscribePush(subscription);
  return 'enabled';
}

export async function disablePushNotifications():Promise<void> {
  if(!pushNotificationsSupported()) return;
  const registration=await navigator.serviceWorker.ready;
  const subscription=await registration.pushManager.getSubscription();
  if(subscription){
    await apiClient.unsubscribePush(subscription.endpoint);
    await subscription.unsubscribe();
  }
}
