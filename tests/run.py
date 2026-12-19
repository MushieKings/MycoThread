"""Run from the project root as an unprivileged Linux user, with Python, Git and Node 22+."""
import tempfile, subprocess as sp,os,sys,json
from pathlib import Path
from contextlib import contextmanager
@contextmanager
def fixture():
    with tempfile.TemporaryDirectory() as home:
        global root,unselected,state,writer,folder,log
        root=Path(home)
        os.environ.update(HOME=home,XDG_CONFIG_HOME=home+'/.config',XDG_CURRENT_DESKTOP='',KDE_FULL_SESSION='',
                          DBUS_SESSION_BUS_ADDRESS='unix:path=/missing-mycothread-test-bus')
        unselected=root/'Unselected folder'
        state=root/'.config/mycothread/state.json'
        writer=root/'AI/MycoThread/writer.py'
        folder=root/'Selected folder'
        log=folder/'mycothread.md'
        yield
def run(*args,script='myco_thread.py',ok=True):
    r=sp.run([sys.executable,str(script),*args],capture_output=True,text=True,timeout=10)
    assert (r.returncode==0)==ok,(args,r)
    return r.stdout+r.stderr
def data():
    return json.loads(state.read_text())
def send(op,ok=True,env=None,session='c'*32,**args):
    import struct
    msg=json.dumps(dict(op=op,site='chatgpt.com',chat='abc',session=session,page='b'*32,**args)).encode()
    raw=sp.run([str(writer),'chrome-extension://oaglfjggpfbgcadhgfimlmgkkhhnfgfo/'],env=env,input=struct.pack('=I',len(msg))+msg,capture_output=True,check=True)
    r=json.loads(raw.stdout[4:])
    assert r['ok']==ok,r
    return r
def assign():
    pid=data()['preferred']
    send('assign',revision=data()['revision'],project=pid)
    send('save',token=send('resolve')['token'],project=pid,role='user',occurrence=1,text='Test entry')
with fixture():
    run('install','brave')
    folder.mkdir()
    log.touch(mode=0o600)
    ino=log.stat().st_ino
    run('add-project',folder)
    pid=data()['preferred']
    assert send('view')['projects'][0]['empty'] and log.read_bytes()==b''
    def edit_empty(filename,approval=''):
        return send('rename',name='Empty',filename=filename,project=pid,revision=data()['revision'],approval=approval)
    assert 'Initialized' in edit_empty(log.name)['status']
    header=log.read_bytes()
    assert header.startswith(b'# MycoThread') and log.stat().st_ino==ino
    assert not send('resolve')['on']
    log.write_bytes(b'')
    send('assign',revision=data()['revision'],project=pid)
    assert log.read_bytes()==header
    token=send('resolve')['token']
    log.write_bytes(b'')
    def record():
        return send('save',token=token,project=pid,role='assistant',occurrence=1,text='Brand new answer')
    assert record()['status']=='Saved' and record()['status']=='Already saved'
    original=log.read_bytes()
    assert original.startswith(header) and original.count(header)==1 and original.count(b'Brand new answer')==1
    dest=folder/'Another.md'
    dest.touch()
    pending=edit_empty(dest.name)
    assert pending['approval'] and dest.read_bytes()==b''
    edit_empty(dest.name,pending['approval'])
    assert dest.read_bytes()==header and log.read_bytes()==original and send('resolve')['paused']
    dest.write_bytes(b'')
    pending=edit_empty('Final.md')
    edit_empty('Final.md',pending['approval'])
    assert (folder/'Final.md').read_bytes()==header
    print('Zero-byte registration, project save, assignment, active append, switch, rename and dedup passed')
# Isolated KWin fixtures. Never touch real desktop settings.
with fixture():
    import runpy
    from unittest.mock import patch
    from types import SimpleNamespace
    app=runpy.run_path('myco_thread.py',run_name='mycothread_test')
    handle=app['routing']
    rules=app['KWIN_RULES']
    rules.parent.mkdir(parents=True,exist_ok=True)
    external=b'[other]\nDescription=Other rule\nabove=false\naboverule=2\n# keep this comment\n'
    before=b'[General]\ncount=1\nrules=other\n\n'+external
    rules.write_bytes(before)
    imported=Path('MycoThread.kwinrule').read_bytes().split(b'\n',1)[1]
    def status():
        return handle(dict(op='keepAbove'))
    def change(enabled):
        return handle(dict(op='setKeepAbove',enabled=enabled))
    def blocked():
        original=rules.read_bytes()
        try:change(False)
        except ValueError:pass
        else:raise AssertionError('Expected a conflict')
        assert rules.read_bytes()==original
    def stub(*args,**kwargs):
        cmd=args[0]
        assert cmd[:4]==['/usr/bin/busctl','--user','--timeout=2s','call']
        if cmd[-1]=='reconfigure':
            assert cmd[4:]==['org.kde.KWin','/KWin','org.kde.KWin','reconfigure']
            return SimpleNamespace(returncode=0,stdout=b'')
        assert cmd[-3:]==['NameHasOwner','s','org.kde.KWin']
        return SimpleNamespace(returncode=0,stdout=b'b true\n')
    with patch('subprocess.run',side_effect=stub):
        assert not status()['enabled'] and rules.read_bytes()==before
        assert change(True)['enabled']
        assert (app['STATE_DIR']/'kwinrulesrc.before-myco').read_bytes()==before
        added=rules.read_bytes()
        assert external in added and imported in added and b'count=2' in added
        assert change(True)['enabled'] and rules.read_bytes()==added
        # Simulate KDE importing the manual rule into a different group.
        manual=b'[General]\ncount=2\nrules=imported,other\n\n[imported]\n'+imported+b'\n'+external
        rules.write_bytes(manual)
        assert status()['enabled']
        assert not change(False)['enabled']
        kept=rules.read_bytes()
        assert external in kept and b'rules=other\n' in kept and b'count=1' in kept and b'imported' not in kept
        assert not change(False)['enabled'] and rules.read_bytes()==kept
        assert (app['STATE_DIR']/'kwinrulesrc.last').read_bytes()==manual
        assert (app['STATE_DIR']/'kwinrulesrc.before-myco').read_bytes()==before
        for conflict in [manual.replace(b'above=true',b'above=false'),manual.replace(b'count=2',b'count=4'),
                         manual.replace(b'[imported]',b'[imported]\nextra=true'),
                         manual.replace(b'rules=imported,other',b'rules=other,other'),
                         manual.replace(b'count=2',b'count=3').replace(b'rules=imported',b'rules=dup,imported')+b'[dup]\n'+imported]:
            rules.write_bytes(conflict)
            blocked()
        rules.write_bytes(before)
        lock=rules.with_name('kwinrulesrc.lock')
        lock.write_bytes(b'busy');blocked();assert lock.read_bytes()==b'busy'
        lock.unlink()
        alt=root/'Other'
        rules.rename(alt)
        rules.symlink_to(alt);blocked();rules.unlink()
        assert alt.read_bytes()==before
        assert change(True)['enabled'] and not change(False)['enabled']
        modern=b'[$Version]\nupdate_info=example\n\n[General]\nOrder=steam,imported,other\nrules=\n\n[imported]\n'+imported+b'\n'+external
        for sample in (modern,modern.replace(b'rules=\n',b'rules=imported\ncount=1\n'),
                       modern.replace(b'steam,imported,other',b'steam,other')):
            rules.write_bytes(sample)
            assert status()['enabled']
            assert not change(False)['enabled']
            kept=rules.read_bytes()
            assert b'Order=steam,other\n' in kept and b'rules=' not in kept and b'count=' not in kept
            assert external in kept and b'update_info=example' in kept
            app['setup_kwin'](False)
            assert rules.read_bytes()==kept and not status()['enabled']
            app['setup_kwin'](True)
            assert status()['enabled'] and b'Order=steam,other,' in rules.read_bytes()
            assert external in rules.read_bytes() and b'rules=' not in rules.read_bytes()
        assert (app['STATE_DIR']/'kwinrulesrc.before-myco').read_bytes()==before
        with patch('os.access',return_value=True),patch('subprocess.Popen') as launch:
            assert handle(dict(op='openWindowRules'))['ok']
            assert launch.call_args.args[0]==['/usr/bin/kcmshell6','kcm_kwinrules']
    with patch('subprocess.run',side_effect=FileNotFoundError):
        assert not status()['available']
        original=rules.read_bytes()
        assert not change(True)['available'] and rules.read_bytes()==original
    print('KWin manual import, scoped edits, idempotency, backups, conflicts, symlinks and unavailable desktop passed')
for mode in ('native','flatpak'):
    for exists in (False,True):
        with fixture():
            if exists:
                unselected.mkdir(parents=True)
                (unselected/'keep.txt').write_text('keep')
            proc=None
            try:
                if mode=='native':
                    run('install','brave','firefox','chromium','chrome')
                else:
                    proc=sp.Popen([sys.executable,'myco_thread.py','flatpak'],stdout=sp.PIPE,stderr=sp.STDOUT,text=True)
                    for line in proc.stdout:
                        if 'listening on' in line:break
                    else:raise AssertionError("no bridge")
                assert 'No projects' in run('projects')
                run('doctor')
                for name in ['extension','firefox']:
                    for f in (writer.parent/name).glob('*.js'):
                        sp.run(['node','--check',f],check=True)
                assert data()['preferred']=='' and not data()['projects']
                assert send('view')['projects']==[] and not send('resolve')['on']
                assert "No projects" in run('update-warnings','--include-history',ok=False)
                assert data()['app']=='mycothread'
                assert state.is_file() and writer.is_file()
                assert json.loads((writer.parent/'firefox/manifest.json').read_bytes())['browser_specific_settings']['gecko']['id']=='mycothread@local.invalid'
                folder.mkdir()
                run('add-project',folder)
                assert not log.exists()
                assert 'no transcript' in run('update-warnings','--include-history',ok=False)
                assert not log.exists()
                assign()
                before=log.read_bytes()
                run('update-warnings','--include-history')
                extra=root/'Extra'; extra.mkdir()
                run('add-project',extra)
                assert 'Specify a registered' in run('update-warnings','--include-history',ok=False)
                assert 'not registered' in run('update-warnings','--include-history',unselected,ok=False)
                run('update-warnings','--include-history',folder)
                assert log.read_bytes()==before and not list(extra.iterdir())
                assert unselected.exists()==exists
                if exists:assert list(unselected.iterdir())==[unselected/'keep.txt'] and (unselected/'keep.txt').read_text()=='keep'
                print(mode, 'unselected directory present' if exists else 'unselected directory absent','passed')
            finally:
                if proc:proc.terminate();proc.wait()
with fixture():
    run('install','brave')
    folder.mkdir()
    run('add-project',folder)
    assign()
    pid=data()['preferred']
    def action(op,**kw):
        return send(op,revision=data()['revision'],project=pid,**kw)
    assert send('resolve')['captureMode']=='assisted'
    first=send('resolve')['token']
    action('pause')
    assert not send('resolve')['on'] and send('view')['paused']
    action('resume')
    assert first!=send('resolve')['token']
    action('mode',mode='full')
    action('skip')
    assert send('view')['skip']
    assert action('turn',token=send('resolve')['token'])['skipped']
    assert not action('turn',token=send('resolve')['token'])['skipped']
    action('mode',mode='response')
    cfg=send('resolve')
    assert not cfg['auto'] and cfg['replies']
    send('save',ok=False,project=pid,token=cfg['token'],role='user',text='Prompt excluded',occurrence=1,automatic=True)
    send('save',project=pid,token=cfg['token'],role='assistant',text='Response included',occurrence=1,automatic=True)
    assert 'Prompt excluded' not in log.read_text() and 'Response included' in log.read_text()
    for key in ('settleSeconds','replyMinutes','promptSeconds'):
        values=dict(data()['options'])
        values[key]=0
        send('settings',ok=False,values=values,revision=data()['revision'])
    # Two browser sessions can confirm one project setting at the same time.
    rev=data()['revision']
    for session in ['1'*32,'2'*32]:
        send('mode',revision=rev,project=pid,mode='full',session=session)
    send('mode',revision=rev,project=pid,mode='response',session='2'*32,ok=False)
    assert send('resolve')['captureMode']=='full'
    assert data()['options']['settleSeconds']==2
    for delay in (0.5,1,2,3,5,8,10):
        action('settings',values=dict(data()['options'],settleSeconds=delay))
        assert send('resolve')['settleSeconds']==delay
    for invalid in (True,False,0.05,0.75,4,'0.5'):
        send('settings',revision=data()['revision'],values=dict(data()['options'],settleSeconds=invalid),ok=False)
    action('settings',values=dict(data()['options'],settleSeconds=0.5))
    action('mode',mode='manual')
    assert not send('resolve')['auto'] and not send('resolve')['replies']
    def git(*args):
        sp.run(['git','-C',folder,*args],check=True,capture_output=True)
    git('init')
    assert 'Git can include' in action('git')['status'],action('git')
    (folder/'.gitignore').write_text(log.name+'\n')
    assert 'Git ignores' in action('git')['status']
    git('add','-f',log.name)
    assert 'already tracks' in action('git')['status']
    assert 'Test entry' in log.read_text()
    run('upgrade')
    assert send('resolve')['captureMode']=='manual'
    assert send('resolve')['settleSeconds']==0.5
    run('uninstall')
    assert log.is_file() and not writer.exists()
    print('Mode, pause, skip, Git visibility, upgrade, uninstall passed')
with fixture():
    run('install','brave')
    folder.mkdir()
    run('add-project',folder)
    def edit(filename,approval='',ok=True):
        return send('rename',ok=ok,name='Demo',filename=filename,approval=approval,
                    revision=data()['revision'],project=data()['preferred'])
    assert edit('Notes 🍄')['ok']
    dest=folder/'Notes 🍄.md'
    assert list(folder.iterdir())==[dest] and dest.stat().st_mode & 0o777==0o600
    header=dest.read_bytes()
    assert header.startswith(b'# MycoThread') and b'mycothread-entry' not in header
    assert send('view')['projects'][0]['filename']==dest.name
    assert not send('view')['projects'][0]['missing'] and not send('resolve')['on']
    assign()
    original=dest.read_bytes()
    token=send('resolve')['token']
    assert edit(dest.name)['status']=='Project saved.' and dest.read_bytes()==original
    dest.unlink()
    assert send('view')['projects'][0]['missing'] and not dest.exists()
    assert 'Created' in edit(dest.name)['status'] and dest.read_bytes()==header
    assert send('resolve')['on'] and send('resolve')['token']==token
    assert send('save',token=token,project=data()['preferred'],role='user',
                occurrence=1,text='Test entry')['status']=='Saved'
    original=dest.read_bytes()
    dest.write_bytes(b'unrelated')
    edit(dest.name,ok=False)
    assert dest.read_bytes()==b'unrelated'
    dest.write_bytes(original)
    print('Explicit Save creates a missing log, retains active links and preserves existing files')
    for invalid in ['',None,22,'..','../other','folder/log.md','/tmp/log.md','.md','a\nb', '🍄'*70]:
        edit(invalid,ok=False)
    for bad in [b' ',b'notes',b'# MycoThread chat log\n\nNot a log']:
        log.write_bytes(bad)
        edit(log.name,ok=False)
        assert log.read_bytes()==bad
        log.unlink()
    log.symlink_to(dest)
    edit(log.name,ok=False)
    log.unlink()
    os.link(dest,log)
    edit(log.name,ok=False)
    log.unlink()
    preview=edit('mycothread')
    assert preview['action']=='Rename file' and dest.read_bytes()==original
    log.write_text('Created after confirmation prompt')
    edit(log.name,preview['approval'],ok=False)
    assert log.read_text()=='Created after confirmation prompt'
    log.unlink()
    edit(log.name,preview['approval'])
    assert log.read_bytes()==original and not dest.exists()
    assert send('resolve')['token']==token
    assert send('save',token=token,project=data()['preferred'],role='user',
                occurrence=1,text='Test entry')['status']=='Already saved'
    run('upgrade')
    assert log.read_bytes()==original
    # A second installation has no record of this folder or its transcript.
    env=dict(os.environ,HOME=str(root/'fresh'),XDG_CONFIG_HOME=str(root/'fresh'/'.config'))
    def fresh(*args):
        sp.run([sys.executable,'myco_thread.py',*args],env=env,check=True,capture_output=True)
    fresh('install','brave')
    fresh('add-project',folder)
    assert log.read_bytes()==original
    old_writer=writer
    writer=root/'fresh/AI/MycoThread/writer.py'
    view=send('view',env=env)
    assert view['projects'][0]['filename']==log.name and not view['active']
    send('assign',env=env,revision=view['revision'],project=view['preferred'])
    fresh_token=send('resolve',env=env)['token']
    def save_fresh(text):
        return send('save',env=env,project=view['preferred'],token=fresh_token,role='user',occurrence=1,text=text)
    assert save_fresh('Test entry')['status']=='Already saved'
    save_fresh('Continue existing log')
    assert log.read_bytes().startswith(original) and log.read_text().count('Test entry')==1
    writer=old_writer
    other=log.read_bytes()
    dest.write_bytes(original)
    preview=edit(dest.name)
    assert preview['action']=='Use existing log'
    edit(dest.name,preview['approval'])
    assert send('resolve')['paused']
    send('save',ok=False,token=token,project=data()['preferred'],role='user',occurrence=1,text='old queue')
    send('resume',project=data()['preferred'],revision=data()['revision'])
    send('save',token=send('resolve')['token'],project=data()['preferred'],role='user',occurrence=1,text='after switch')
    assert log.read_bytes()==other and dest.read_bytes().startswith(original) and 'after switch' in dest.read_text()
    run('upgrade')
    assert send('view')['projects'][0]['filename']==dest.name
    # The folder identifies the project. Changing a filename does not fork it.
    active=send('resolve')
    run('add-project',folder)
    alias=folder.parent/'Alias'
    alias.symlink_to(folder,target_is_directory=True)
    send('addFolder',folder=str(alias))
    v=send('view')
    assert len(v['projects'])==1 and v['preferred']==v['active']==active['project']
    assert v['projects'][0]['filename']==dest.name and send('resolve')['token']==active['token']
    second=root/'Project B'
    second.mkdir()
    run('add-project',second)
    other_id=data()['preferred']
    send('rename',project=other_id,revision=data()['revision'],name='Another',filename=dest.name)
    v=send('view')
    assert len(v['projects'])==2 and {p['filename'] for p in v['projects']}=={dest.name}
    assert v['active']==active['project'] and v['active']!=other_id
    print('One project per folder, aliases, identical filenames in separate projects passed')
    print('Filename settings, collisions, active rename, fresh install, duplicates and switching passed')
with fixture():
    run('install','brave')
    folder.mkdir()
    run('add-project',folder)
    assign()
    initial=log.read_bytes()
    standard=send('view')['defaultEntryWarning']
    assert (' — '+standard+'\n').encode() in initial
    # Simulate the previous settings file with a disabled warning and no text field.
    prior=data()
    del prior['options']['entryWarning']
    prior['options']['warnings']=False
    state.write_text(json.dumps(prior))
    view=send('view')
    assert view['options']['entryWarning']==standard and not view['options']['warnings']
    args=dict(project=view['preferred'],token=send('resolve')['token'],role='user',occurrence=1)
    def warning(enabled,text,ok=True):
        view=send('view')
        values=dict(view['options'],warnings=enabled,entryWarning=text)
        send('settings',revision=view['revision'],values=values,ok=ok)
    custom='🍄 Context only — no approvals'
    for bad in (None,42,'bad\n## heading','bad\rline','bad\0text','bad\u2028line'):
        warning(True,bad,ok=False)
    warning(True,'  '+custom+'  ')
    run('upgrade')
    assert send('view')['options']['entryWarning']==custom
    assert send('save',**args,text='Test entry')['status']=='Already saved'
    assert log.read_bytes()==initial
    send('save',**args,text='Custom')
    warning(False,custom)
    assert send('view')['options']['entryWarning']==custom
    send('save',**args,text='Hidden')
    warning(True,'   ')
    assert send('view')['options']['entryWarning']==standard
    send('save',**args,text='Reset')
    final=log.read_bytes()
    assert final.startswith(initial)
    headings=[line for line in final.decode().splitlines() if line.startswith('## ')]
    assert len(headings)==4 and headings[1].endswith(' — '+custom)
    assert ' — ' not in headings[2] and headings[3].endswith(' — '+standard)
    warning(False,custom)
    run('update-warnings')
    restored=send('view')['options']
    assert restored['warnings'] and restored['entryWarning']==standard and log.read_bytes()==final
    print('Timestamp warning migration, validation, persistence, reset, history and duplicates passed')
for family in ('chrome','firefox'):
    with fixture():
        folder.mkdir()
        # Simulate a host with no picker binaries and a missing Tk shared library.
        (root/'tkinter.py').write_text('raise ImportError("libtk8.6.so: cannot open shared object file: No such file or directory")')
        env=dict(os.environ,PATH=str(root),PYTHONPATH=str(root),DBUS_SESSION_BUS_ADDRESS='unix:path=/missing-mycothread-test-bus')
        proc=sp.Popen([sys.executable,'myco_thread.py','flatpak'],env=env,stdout=sp.PIPE,stderr=sp.STDOUT,text=True)
        try:
            for line in proc.stdout:
                if 'listening on' in line:break
            else:raise AssertionError('No bridge')
            # Exercise the real native rule editor in a temp home. Never contact
            # a real desktop bus from the UI tests.
            writer.write_text(writer.read_text().replace('def kwin_bus(reload=False):',
                'def kwin_bus(reload=False):\n    return True',1))
            sp.run(['node','tests/browser.cjs',family],check=True,timeout=240)
            assert 'Last successful browser' in run('doctor')
        finally:
            proc.terminate();proc.wait()
