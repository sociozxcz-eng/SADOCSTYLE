import { connectClothingReview } from './clothing-review.js?v=perfiles1';

const storeUrl = 'https://sadocstyle.pages.dev/';

const login = document.querySelector('#seller-login');
const signup = document.querySelector('#seller-signup');
const edit = document.querySelector('#seller-edit');
const signout = document.querySelector('#seller-signout');
const message = document.querySelector('#seller-message');
const guest = document.querySelector('#seller-guest');
const profile = document.querySelector('#seller-profile');
const sellerHeader = document.querySelector('#seller-header');

function username(value) {
  const name = String(value ?? '').normalize('NFKC').trim();
  if (!/^[\p{L}\p{N} ._-]{3,24}$/u.test(name) || !/[\p{L}\p{N}]/u.test(name)) return '';
  const compact = name.toLowerCase().replace(/[ ._-]/g, '');
  return compact === 'sadox777' || compact === 'sadoc777x' || compact === 'sadocstyle' ? '' : name;
}

function pickupDetails(data) {
  const pickup_city = String(data.get('pickup_city') || '').trim();
  const pickup_address = String(data.get('pickup_address') || '').trim();
  if (pickup_city.length < 2 || pickup_address.length < 5) {
    throw new Error('Escribe el municipio y la dirección completa de recogida.');
  }
  return { pickup_city, pickup_address };
}

const testGuide = document.createElement('button');
testGuide.type = 'button';
testGuide.textContent = 'Generar guía de prueba';
testGuide.hidden = true;
signout.before(testGuide);
function renderAccount(user) {
  testGuide.hidden = user?.id !== '6b0e789c-4407-435c-8f89-1bd585d1818f';
  guest.hidden = Boolean(user);
  profile.hidden = !user;
  const owner = Boolean(user && user.app_metadata?.sadoc_role === 'owner');
  const verifiedName = user?.app_metadata?.sadoc_verified_name === 'sadox777' ? 'sadox777' : '';
  const avatar = sellerHeader.querySelector('.seller-avatar');
  const label = sellerHeader.querySelector('strong');
  sellerHeader.querySelector('.owner-badge').hidden = !(verifiedName || owner);

  if (!user) {
    label.textContent = 'Registrarse';
    const image = document.createElement('img');
    image.alt = '';
    image.src = 'assets/perfil-invitado.jpg';
    avatar.replaceChildren(image);
    return;
  }

  const profileName = username(user.user_metadata?.username);
  const name = verifiedName || (owner ? 'Sadoc777x' : profileName || 'Mi cuenta');
  const source = user.user_metadata?.avatar;
  label.textContent = name;
  edit.elements.username.value = verifiedName || profileName;
  edit.elements.username.readOnly = Boolean(verifiedName);
  if(edit.elements.public_bio) edit.elements.public_bio.value = user.user_metadata?.public_bio || '';
  for (const field of ['pickup_city', 'pickup_address']) {
    if (edit.elements[field]) edit.elements[field].value = user.user_metadata?.[field] || '';
  }
  document.querySelector('#seller-welcome-title').textContent =
    `¡Te damos la bienvenida a SADOCSTYLE, ${name}!`;
  avatar.textContent = Array.from(name)[0].toUpperCase();
  if (typeof source === 'string' && source.length <= 6000 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(source)) {
    const image = document.createElement('img');
    image.alt = '';
    image.src = source;
    avatar.replaceChildren(image);
  }
}

async function avatarThumbnail(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Elige una foto JPG, PNG o WebP de hasta 8 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 80;
    const context = canvas.getContext('2d');
    const side = Math.min(bitmap.width, bitmap.height);
    context.fillStyle = 'white';
    context.fillRect(0, 0, 80, 80);
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 80, 80);
    const image = canvas.toDataURL('image/jpeg', 0.72);
    if (!image.startsWith('data:image/jpeg;') || image.length > 6000) {
      throw new Error('No se pudo guardar esta foto. Prueba con otra.');
    }
    return image;
  } finally {
    bitmap.close();
  }
}

function authMessage(error) {
  if (error.code === 'invalid_credentials') return 'Revisa tu correo y contraseña.';
  if (error.code === 'email_not_confirmed') return 'Confirma tu correo antes de entrar.';
  if (error.code === 'email_address_not_authorized') return 'Este correo todavía no está habilitado para recibir confirmaciones.';
  if (error.code === 'over_email_send_rate_limit' || error.status === 429) return 'Espera un momento antes de volver a intentarlo.';
  if (error.code === 'weak_password') return 'Elige una contraseña más fuerte.';
  if (error.name === 'AuthRetryableFetchError') return 'No se pudo conectar. Inténtalo otra vez.';
  return error.name === 'Error' ? error.message : 'No se pudo completar la solicitud. Inténtalo otra vez.';
}

function handle(form, action) {
  const button = form.querySelector('button[type="submit"], button:not([type])');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    message.textContent = 'Un momento…';
    try {
      message.textContent = await action(new FormData(form));
    } catch (error) {
      message.textContent = authMessage(error);
    } finally {
      if (form.elements.password) form.elements.password.value = '';
      button.disabled = false;
    }
  });
  button.disabled = false;
}

try {
  const { client } = await import('./shop-client.js');
  const requestEmail = document.querySelector('#request-email-change');
  const verifyEmail = document.querySelector('#confirm-email-change');
  const emailStatus = document.querySelector('#email-change-status');
  let ownerId;
  function emailView(user, pending = user?.new_email) {
    if (!requestEmail) return;
    if (ownerId !== user?.id) {
      requestEmail.reset();
      verifyEmail.reset();
      emailStatus.textContent = '';
      ownerId = user?.id;
    }
    const addresses = verifyEmail.elements.address;
    const previous = addresses.value;
    addresses.replaceChildren();
    verifyEmail.hidden = !pending || !user || user.email === pending;
    if (!verifyEmail.hidden) {
      for (const address of [pending, user.email]) addresses.add(new Option(address,address));
      if ([...addresses.options].some(option => option.value === previous)) addresses.value = previous;
    }
  }
  if (requestEmail) {
    requestEmail.querySelector('button').disabled = false;
    requestEmail.onsubmit = async event => {
      event.preventDefault();
      const button = requestEmail.querySelector('button');
      button.disabled = true;
      try {
        const next = requestEmail.elements.email.value.trim().toLowerCase();
        const {data:{user},error:lookup} = await client.auth.getUser();
        if (lookup || !user) throw new Error('Inicia sesión para cambiar el correo.');
        if (user.email.toLowerCase() === next) throw new Error('Escribe un correo distinto al actual.');
        const {data,error} = await client.auth.updateUser({email:next},{emailRedirectTo:storeUrl});
        if (error) throw error;
        emailView(data.user,next);
        emailStatus.textContent = 'Revisa el correo nuevo y el actual. Confirma cada mensaje que recibas con su código o enlace.';
      } catch(error) { emailStatus.textContent = authMessage(error); }
      finally { button.disabled = false; }
    };
    verifyEmail.onsubmit = async event => {
      event.preventDefault();
      const button = verifyEmail.querySelector('button');
      button.disabled = true;
      const address = verifyEmail.elements.address.value;
      try {
        const {error} = await client.auth.verifyOtp({email:address,token:verifyEmail.elements.code.value.trim(),type:'email_change'});
        if (error) throw error;
        verifyEmail.elements.code.value = '';
        const {data:{user},error:lookup} = await client.auth.getUser();
        if (lookup || !user) throw new Error('Actualiza la página para comprobar el cambio.');
        emailView(user);
        if (!verifyEmail.hidden) {
          const other = [...verifyEmail.elements.address.options].find(option => option.value !== address);
          if(other) verifyEmail.elements.address.value = other.value;
        }
        emailStatus.textContent = user.new_email ? 'Código confirmado. Revisa el otro correo para terminar.' : 'Correo actualizado a ' + user.email + '.';
      } catch(error) { emailStatus.textContent = authMessage(error); }
      finally { button.disabled = false; }
    };
  }
  const forgot = document.createElement('button');
  forgot.type = 'button';
  forgot.textContent = '¿Olvidaste tu contraseña?';
  forgot.style.cssText = 'background:transparent;border:0;color:inherit;text-decoration:underline;cursor:pointer;padding:12px';
  login.append(forgot);
  forgot.onclick = async () => {
    const email = login.elements.email;
    if (!email.reportValidity()) return;
    forgot.disabled = true;
    try {
      const { error } = await client.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: storeUrl });
      if (error) throw error;
      message.textContent = 'Si la cuenta existe, recibirás un enlace de recuperación. Revisa también correo no deseado.';
    } catch (error) { message.textContent = authMessage(error); }
    finally { forgot.disabled = false; }
  };
  const recovery = document.createElement('dialog');
  recovery.style.cssText = 'max-width:90vw;width:400px;border:1px solid #ccc;border-radius:16px;padding:24px';
  recovery.innerHTML = '<form class="form"><h3>Nueva contraseña</h3><label>Contraseña nueva<input type="password" name="password" autocomplete="new-password" minlength="8" required></label><label>Confirmar contraseña<input type="password" name="confirm" autocomplete="new-password" minlength="8" required></label><p role="status"></p><button class="blackbutton" type="submit">Guardar contraseña</button></form>';
  document.body.append(recovery);
  recovery.addEventListener('cancel', e => e.preventDefault());
  const resetForm = recovery.querySelector('form');
  resetForm.onsubmit = async e => {
    e.preventDefault();
    const status = recovery.querySelector('p');
    const button = resetForm.querySelector('button');
    if (resetForm.elements.password.value !== resetForm.elements.confirm.value) { status.textContent = 'Las contraseñas no coinciden.'; return; }
    button.disabled = true;
    try {
      const { error } = await client.auth.updateUser({password: resetForm.elements.password.value});
      if (error) throw error;
      resetForm.reset();
      recovery.close();
      message.textContent = 'Contraseña actualizada correctamente.';
      location.hash = 'registro';
    } catch (error) { status.textContent = authMessage(error); }
    finally { button.disabled = false; }
  };
  handle(login, async data => {
    const { error } = await client.auth.signInWithPassword({
      email: data.get('email').trim(),
      password: data.get('password')
    });
    if (error) throw error;
    return 'Sesión iniciada.';
  });

  handle(signup, async data => {
    const name = username(data.get('username'));
    if (!name) throw new Error('Elige un nombre válido de 3 a 24 caracteres.');
    const metadata = { username: name, ...pickupDetails(data) };
    const photo = data.get('photo');
    if (photo.size) metadata.avatar = await avatarThumbnail(photo);
    const { error } = await client.auth.signUp({
      email: data.get('email').trim(),
      password: data.get('password'),
      options: { data: metadata, emailRedirectTo: storeUrl }
    });
    if (error) throw error;
    signup.reset();
    return 'Si el correo puede registrarse, recibirás un enlace para confirmar tu cuenta.';
  });

  handle(edit, async data => {
    const name = edit.elements.username.readOnly ? 'sadox777' : username(data.get('username'));
    if (!name) throw new Error('Elige un nombre válido de 3 a 24 caracteres.');
    const photo = data.get('photo');
    const metadata = { username: name, ...pickupDetails(data) };
    if (photo.size) metadata.avatar = await avatarThumbnail(photo);
    metadata.public_bio = String(data.get('public_bio') || '').trim().slice(0,240);
    const { data: result, error } = await client.auth.updateUser({ data: metadata });
    if (error) throw error;
    edit.elements.photo.value = '';
    renderAccount(result.user);
    return 'Perfil guardado.';
  });

  testGuide.addEventListener('click', async () => {
    testGuide.disabled = true;
    message.textContent = 'Generando la guía de prueba…';
    try {
      const {data, error} = await client.functions.invoke('enviala-prueba', {body:{}});
      if (error) {
        const detail = await error.context?.json?.().catch(() => null);
        throw new Error(detail?.error || 'No se pudo confirmar la guía. Revisa tu sesión.');
      }
      message.textContent = 'Guía de prueba: ' + data.guia;
    } catch (error) {
      message.textContent = error.message;
    } finally {
      testGuide.disabled = false;
    }
  });
  signout.addEventListener('click', async () => {
    signout.disabled = true;
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      message.textContent = 'Sesión cerrada.';
    } catch (error) {
      message.textContent = authMessage(error);
    } finally {
      signout.disabled = false;
    }
  });
  signout.disabled = false;

  const refreshClothing = connectClothingReview(client);
  client.auth.onAuthStateChange((event, session) => {
    if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT'].includes(event)) {
      setTimeout(() => refreshClothing(session?.user).catch(console.error), 0);
    }
    renderAccount(session?.user);
    emailView(session?.user);
    if (event === 'PASSWORD_RECOVERY' && session) setTimeout(() => { if (!recovery.open) recovery.showModal(); }, 0);
    if (event === 'INITIAL_SESSION') message.textContent = '';
  });
} catch {
  message.textContent = 'El acceso a las cuentas no está disponible en este momento. Recarga la página para intentarlo otra vez.';
}
