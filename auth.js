(() => {
  const cfg = window.ATLAS_SUPABASE_CONFIG || {};
  const ready = Boolean(cfg.url && cfg.publishableKey && window.supabase?.createClient);
  const box = document.createElement('section');
  box.className = 'account-panel';
  box.innerHTML = '<div class="account-heading"><b>Conta e família</b><span id="accountStatus">Modo local</span></div>' +
    '<div id="accountMessage" class="account-message">Configure o Supabase para ativar contas e compartilhamento seguro.</div>' +
    '<form id="accountForm" class="account-form"><label>E-mail<input name="email" type="email" autocomplete="email" required></label><label>Senha<input name="password" type="password" minlength="8" autocomplete="current-password" required></label><div class="account-actions"><button type="submit" value="login">Entrar</button><button type="submit" value="signup">Criar conta</button></div></form>' +
    '<div id="familyTools" hidden><form id="familyCreate" class="account-form"><label>Nova árvore familiar<input name="name" required minlength="2" maxlength="120" placeholder="Ex.: Família Simões"></label><button type="submit">Criar árvore</button></form>' +
    '<label class="account-label">Minhas famílias<select id="familySelect"><option value="">Selecione uma família</option></select></label>' +
    '<form id="inviteForm" class="account-form"><label>Convidar por e-mail<input name="email" type="email" required placeholder="parente@email.com"></label><label>Permissão<select name="role"><option value="contributor">Colaborador</option><option value="editor">Editor</option><option value="viewer">Somente leitura</option></select></label><button type="submit">Gerar convite</button></form>' +
    '<label class="account-label">Código de convite<input id="inviteToken" placeholder="Cole o código recebido"></label><button type="button" id="acceptInvite">Aceitar convite</button><button type="button" id="copyInvite" hidden>Copiar convite</button></div>' +
    '<button type="button" id="accountLogout" class="account-logout" hidden>Sair da conta</button>';
  const sidebar = document.querySelector('.sidebar-bottom');
  if (sidebar) sidebar.insertBefore(box, sidebar.querySelector('.version'));
  const msg = box.querySelector('#accountMessage'), form = box.querySelector('#accountForm');
  const status = box.querySelector('#accountStatus'), logout = box.querySelector('#accountLogout');
  const familyTools = box.querySelector('#familyTools'), familySelect = box.querySelector('#familySelect');
  const tokenInput = box.querySelector('#inviteToken'), copyInvite = box.querySelector('#copyInvite');
  if (!ready) { form.hidden = true; return; }
  const client = window.supabase.createClient(cfg.url, cfg.publishableKey);
  let currentUser = null, inviteText = '';
  const say = value => { msg.textContent = value; };
  async function loadFamilies() {
    const { data: memberships, error } = await client.from('family_members').select('family_id,role');
    if (error) { say(error.message); return; }
    const ids = (memberships || []).map(x => x.family_id);
    const { data: families, error: familyError } = ids.length
      ? await client.from('families').select('id,name').in('id', ids)
      : { data: [], error: null };
    if (familyError) { say(familyError.message); return; }
    familySelect.innerHTML = '<option value="">Selecione uma família</option>' +
      (families || []).map(f => '<option value="' + f.id + '">' + f.name.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) + '</option>').join('');
    if (familySelect.options.length > 1) familySelect.selectedIndex = 1;
  }
  async function update(user) {
    currentUser = user || null;
    status.textContent = user ? user.email : 'Desconectado';
    form.hidden = Boolean(user);
    logout.hidden = !user;
    familyTools.hidden = !user;
    if (user) { say('Conta autenticada. Crie uma árvore ou selecione uma família compartilhada.'); await loadFamilies(); }
    else say('Entre ou crie uma conta para continuar.');
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form), email = String(data.get('email')).trim(), password = String(data.get('password'));
    const action = event.submitter?.value;
    say('Conectando…');
    const result = action === 'signup'
      ? await client.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } })
      : await client.auth.signInWithPassword({ email, password });
    if (result.error) { say(result.error.message); return; }
    if (action === 'signup' && !result.data.session) say('Cadastro iniciado. Confirme o e-mail enviado antes de entrar.');
    else await update(result.data.user);
  });
  box.querySelector('#familyCreate').addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentUser) return;
    const name = new FormData(event.currentTarget).get('name');
    say('Criando árvore familiar…');
    const { data, error } = await client.rpc('create_family', { family_name: name });
    if (error) { say(error.message); return; }
    await loadFamilies(); familySelect.value = data; say('Árvore familiar criada. Agora você é o proprietário.');
    event.currentTarget.reset();
  });
  box.querySelector('#inviteForm').addEventListener('submit', async event => {
    event.preventDefault();
    const familyId = familySelect.value;
    if (!familyId) { say('Selecione uma família antes de convidar.'); return; }
    const data = new FormData(event.currentTarget);
    say('Gerando convite…');
    const { data: token, error } = await client.rpc('create_family_invitation', {
      target_family: familyId, invite_email: data.get('email'), invite_role: data.get('role')
    });
    if (error) { say(error.message); return; }
    inviteText = token; tokenInput.value = token; copyInvite.hidden = false;
    say('Convite criado. Copie o código e envie ao familiar; ele precisa entrar com o e-mail convidado.');
    event.currentTarget.reset();
  });
  box.querySelector('#acceptInvite').addEventListener('click', async () => {
    const token = tokenInput.value.trim();
    if (!token) { say('Cole o código do convite.'); return; }
    const { data, error } = await client.rpc('accept_family_invitation', { raw_token: token });
    if (error) { say(error.message); return; }
    await loadFamilies(); familySelect.value = data; say('Convite aceito. A família foi adicionada à sua conta.');
  });
  copyInvite.addEventListener('click', async () => {
    if (!inviteText) return;
    try { await navigator.clipboard.writeText(inviteText); say('Código do convite copiado.'); }
    catch { tokenInput.focus(); tokenInput.select(); say('Selecione e copie o código exibido.'); }
  });
  logout.addEventListener('click', async () => {
    const { error } = await client.auth.signOut();
    if (error) say(error.message); else await update(null);
  });
  client.auth.getUser().then(({ data, error }) => error ? say(error.message) : update(data.user));
  client.auth.onAuthStateChange((_event, session) => update(session?.user || null));
  window.ATLAS_AUTH_CLIENT = client;
})();