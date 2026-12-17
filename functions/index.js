const {randomUUID}=require('node:crypto');
const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const logger=require('firebase-functions/logger');

initializeApp();
const db=getFirestore();
const adminAuth=getAuth();

exports.claimSingleDeviceSession=onCall({region:'us-central1'},async request=>{
  if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
  const uid=request.auth.uid,tokenSessionId=request.auth.token.sessionId;
  const authTime=Number(request.auth.token.auth_time),attemptId=request.data?.attemptId;
  if(!Number.isFinite(authTime)||authTime<=0)throw new HttpsError('unauthenticated','The sign-in token is invalid.');
  if(attemptId!==undefined&&(typeof attemptId!=='string'||attemptId.length<16||attemptId.length>128)){
    throw new HttpsError('invalid-argument','The sign-in attempt is invalid.');
  }

  const ref=db.doc(`users/${uid}/meta/session`);
  let sessionId;
  await db.runTransaction(async tx=>{
    const snapshot=await tx.get(ref);
    const current=snapshot.data()||{};
    if(tokenSessionId){
      if(current.sessionId!==tokenSessionId){
        throw new HttpsError('permission-denied','This account is active on another device. Sign in again to make this device active.');
      }
      sessionId=tokenSessionId;
      return;
    }

    if(attemptId){
      if(current.attemptId===attemptId&&current.sessionId){sessionId=current.sessionId;return}
      if(Number(current.authTime||0)>authTime){
        throw new HttpsError('permission-denied','A newer device session is already active.');
      }
      sessionId=randomUUID();
      tx.set(ref,{authTime,sessionId,attemptId,updatedAt:FieldValue.serverTimestamp()});
      return;
    }

    // Extra tabs for this same Firebase login share its registered session.
    if(current.sessionId&&Number(current.authTime)===authTime){sessionId=current.sessionId;return}
    throw new HttpsError('unauthenticated','Sign in again to register this device session.');
  });

  if(!tokenSessionId){
    try{
      return{active:true,customToken:await adminAuth.createCustomToken(uid,{sessionId})};
    }catch(error){
      logger.error('Failed to sign the single-device custom token. Check IAM Credentials API and the function service account iam.serviceAccounts.signBlob permission.',{
        uid,error:error.message,code:error.code
      });
      throw new HttpsError('internal','The session was registered, but Firebase could not sign the device token. Check Cloud Function logs and grant its service account permission to sign custom tokens.');
    }
  }
  return{active:true};
});
