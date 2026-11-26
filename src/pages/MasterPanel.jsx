import { useState, useEffect } from 'react';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  writeBatch
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, secondaryAuth } from '../services/firebase';

const PASSWORD_DEFAULT = 'Trazo2026!';

export default function MasterPanel() {
  const [empresas, setEmpresas] = useState([]);
  const [allLocales, setAllLocales] = useState([]);
  const [stats, setStats] = useState({ totalEmpresas: 0, totalLocales: 0, totalMatafuegos: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedEmpresa, setSelectedEmpresa] = useState(null);
  const [editingEmpresa, setEditingEmpresa] = useState(null);

  const [form, setForm] = useState({
    nombre: '',
    cuit: '',
    adminEmail: '',
    password: PASSWORD_DEFAULT
  });

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const empSnap = await getDocs(collection(db, 'empresas'));
      const empresasData = empSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const localesSnap = await getDocs(collection(db, 'locales'));
      const localesData = localesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      setAllLocales(localesData);

      let contadorLocalesGlobal = 0;
      let contadorMatafuegosGlobal = 0;

      const empresasConMetricas = empresasData.map(emp => {
        const localesDeEstaEmpresa = localesData.filter(loc => loc.empresaId === emp.id);
        let matafuegosDeEstaEmpresa = 0;

        localesDeEstaEmpresa.forEach(loc => {
          matafuegosDeEstaEmpresa += loc.equipos ? loc.equipos.length : 0;
        });

        contadorLocalesGlobal += localesDeEstaEmpresa.length;
        contadorMatafuegosGlobal += matafuegosDeEstaEmpresa;

        return {
          ...emp,
          cantidadLocales: localesDeEstaEmpresa.length,
          cantidadMatafuegos: matafuegosDeEstaEmpresa
        };
      });

      setStats({
        totalEmpresas: empresasData.length,
        totalLocales: contadorLocalesGlobal,
        totalMatafuegos: contadorMatafuegosGlobal
      });

      setEmpresas(empresasConMetricas);
    } catch (error) {
      console.error("Error al cargar el dashboard central:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // ===================== ALTA DE EMPRESA =====================
  const handleCrearEmpresa = async (e) => {
    e.preventDefault();
    const emailNormalizado = form.adminEmail.trim().toLowerCase();
    const passwordFinal = form.password.trim() || PASSWORD_DEFAULT;

    if (passwordFinal.length < 6) {
      alert("⚠️ La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setSaving(true);

    try {
      await createUserWithEmailAndPassword(secondaryAuth, emailNormalizado, passwordFinal);
      await signOut(secondaryAuth);

      const nuevaEmpresaId = `emp_${Date.now()}`;

      await setDoc(doc(db, 'empresas', nuevaEmpresaId), {
        nombre: form.nombre.trim(),
        cuit: form.cuit.trim(),
        adminId: emailNormalizado,
        fechaAlta: new Date().toLocaleDateString('es-AR')
      });

      await setDoc(doc(db, 'usuarios', emailNormalizado), {
        email: emailNormalizado,
        nombre: `Admin de ${form.nombre.trim()}`,
        rol: 'admin',
        empresaId: nuevaEmpresaId
      });

      alert(
        `✅ ¡Empresa habilitada con éxito!\n\n` +
        `Empresa: ${form.nombre}\n` +
        `Usuario: ${emailNormalizado}\n` +
        `Contraseña inicial: ${passwordFinal}`
      );

      setForm({ nombre: '', cuit: '', adminEmail: '', password: PASSWORD_DEFAULT });
      fetchDashboardData();
    } catch (error) {
      console.error("Error creando inquilino:", error);
      if (error.code === 'auth/email-already-in-use') {
        alert("❌ Ese correo ya está registrado en Firebase Authentication.");
      } else if (error.code === 'auth/invalid-email') {
        alert("❌ El formato del correo electrónico no es válido.");
      } else if (error.code === 'auth/weak-password') {
        alert("❌ La contraseña es muy débil (mínimo 6 caracteres).");
      } else if (error.code === 'auth/operation-not-allowed') {
        alert("❌ Tenés que habilitar 'Correo electrónico/contraseña' en Firebase Console > Authentication > Sign-in method.");
      } else {
        alert("❌ Hubo un error al dar de alta la empresa: " + error.message);
      }
    } finally {
      if (secondaryAuth.currentUser) {
        await signOut(secondaryAuth);
      }
      setSaving(false);
    }
  };

  // ===================== EDICIÓN DE EMPRESA =====================
  const handleOpenEdit = (e, emp) => {
    if (e) e.stopPropagation();
    setSelectedEmpresa(null);
    setEditingEmpresa({
      id: emp.id,
      nombre: emp.nombre || '',
      cuit: emp.cuit || '',
      adminId: emp.adminId || '',
      originalAdminId: (emp.adminId || '').toLowerCase()
    });
  };

  const handleUpdateEmpresa = async (e) => {
    e.preventDefault();
    if (!editingEmpresa) return;

    const nombreLimpio = editingEmpresa.nombre.trim();
    const cuitLimpio = editingEmpresa.cuit.trim();
    const emailNuevo = editingEmpresa.adminId.trim().toLowerCase();
    const emailViejo = editingEmpresa.originalAdminId;

    setSaving(true);
    try {
      await updateDoc(doc(db, 'empresas', editingEmpresa.id), {
        nombre: nombreLimpio,
        cuit: cuitLimpio,
        adminId: emailNuevo
      });

      if (emailViejo && emailViejo !== emailNuevo) {
        await setDoc(doc(db, 'usuarios', emailNuevo), {
          email: emailNuevo,
          nombre: `Admin de ${nombreLimpio}`,
          rol: 'admin',
          empresaId: editingEmpresa.id
        });
        await deleteDoc(doc(db, 'usuarios', emailViejo));
      } else if (emailNuevo) {
        await setDoc(
          doc(db, 'usuarios', emailNuevo),
          {
            email: emailNuevo,
            nombre: `Admin de ${nombreLimpio}`,
            rol: 'admin',
            empresaId: editingEmpresa.id
          },
          { merge: true }
        );
      }

      alert("✅ Empresa actualizada correctamente.");
      setEditingEmpresa(null);
      fetchDashboardData();
    } catch (error) {
      console.error("Error actualizando empresa:", error);
      alert("❌ No se pudo actualizar la empresa: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  // ===================== ELIMINACIÓN EN CASCADA =====================
  const handleEliminarEmpresa = async (emp) => {
    const confirmacion = window.confirm(
      `¿Eliminar definitivamente a "${emp.nombre}"?\n\n` +
      `Esta acción borrará la empresa junto con TODOS sus locales, matafuegos, rutas, técnicos y dueños asociados en Firestore.`
    );
    if (!confirmacion) return;

    setSaving(true);
    try {
      const [localesSnap, usuariosSnap, rutasSnap] = await Promise.all([
        getDocs(query(collection(db, 'locales'), where('empresaId', '==', emp.id))),
        getDocs(query(collection(db, 'usuarios'), where('empresaId', '==', emp.id))),
        getDocs(query(collection(db, 'rutas'), where('empresaId', '==', emp.id)))
      ]);

      const refsAEliminar = [
        ...localesSnap.docs.map(d => d.ref),
        ...usuariosSnap.docs.map(d => d.ref),
        ...rutasSnap.docs.map(d => d.ref),
        doc(db, 'empresas', emp.id)
      ];

      // Firestore permite hasta 500 operaciones por batch; dividimos en bloques de 400
      for (let i = 0; i < refsAEliminar.length; i += 400) {
        const batch = writeBatch(db);
        refsAEliminar.slice(i, i + 400).forEach(ref => batch.delete(ref));
        await batch.commit();
      }

      alert(
        `🗑️ "${emp.nombre}" y todos sus datos fueron eliminados de Firestore.\n\n` +
        `Nota: Si querés volver a registrar el correo "${emp.adminId}" con contraseña en el futuro, borralo también desde Firebase Console > Authentication.`
      );

      setSelectedEmpresa(null);
      setEditingEmpresa(null);
      fetchDashboardData();
    } catch (error) {
      console.error("Error eliminando empresa:", error);
      alert("❌ Hubo un error al eliminar la empresa: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  const localesSeleccionados = selectedEmpresa
    ? allLocales.filter(loc => loc.empresaId === selectedEmpresa.id)
    : [];

  let vigentesEmpresa = 0;
  let vencidosEmpresa = 0;
  const hoy = new Date();

  localesSeleccionados.forEach(loc => {
    (loc.equipos || []).forEach(eq => {
      if (eq.vencimiento && new Date(eq.vencimiento) >= hoy) vigentesEmpresa++;
      else vencidosEmpresa++;
    });
  });

  if (loading) return <div className="p-8 text-steel-2 font-mono text-sm">Procesando métricas globales de Trazo...</div>;

  return (
    <div className="pb-20 font-sans">
      <div className="mb-8 border-b border-steel pb-4">
        <h1 className="text-[24px] text-ink font-oswald uppercase tracking-wide font-semibold m-0 flex items-center gap-2">
          Panel Maestro de Trazo
        </h1>
        <p className="text-steel-2 text-[14px] mt-1">Supervisión de inquilinos y volumen operativo del sistema.</p>
      </div>

      {/* MÉTRICAS GLOBALES */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white border border-steel rounded p-4 shadow-sm flex flex-col justify-center">
          <div className="text-[11px] text-steel-2 uppercase tracking-wider mb-1">Empresas Contratantes</div>
          <div className="font-oswald text-[28px] font-bold text-ink">{stats.totalEmpresas}</div>
        </div>
        <div className="bg-white border border-steel rounded p-4 shadow-sm flex flex-col justify-center">
          <div className="text-[11px] text-steel-2 uppercase tracking-wider mb-1">Locales Administrados</div>
          <div className="font-oswald text-[28px] font-bold text-[#4285F4]">{stats.totalLocales}</div>
        </div>
        <div className="bg-white border border-steel rounded p-4 shadow-sm flex flex-col justify-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-red/5 rounded-bl-full"></div>
          <div className="text-[11px] text-steel-2 uppercase tracking-wider mb-1">Total Matafuegos en el Sistema</div>
          <div className="font-oswald text-[28px] font-bold text-red">{stats.totalMatafuegos}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">

        {/* COLUMNA 1: FORMULARIO DE ALTA */}
        <div className="xl:col-span-1">
          <div className="bg-white border-t-4 border-t-ink border-x border-b border-steel rounded shadow-sm p-6 sticky top-6">
            <h2 className="text-[16px] font-oswald uppercase tracking-wide mb-5">Nueva Empresa Contratante</h2>

            <form onSubmit={handleCrearEmpresa}>
              <div className="mb-4">
                <label className="form-label">Nombre de la Empresa *</label>
                <input required type="text" placeholder="Ej: Matafuegos San Juan" className="form-input" value={form.nombre} onChange={e => setForm({...form, nombre: e.target.value})} />
              </div>
              <div className="mb-4">
                <label className="form-label">CUIT / RUT *</label>
                <input required type="text" placeholder="20-XXXXXXXX-X" className="form-input font-mono" value={form.cuit} onChange={e => setForm({...form, cuit: e.target.value})} />
              </div>
              <div className="mb-4">
                <label className="form-label">Correo del Administrador *</label>
                <input required type="email" placeholder="admin@empresa.com" className="form-input font-mono" value={form.adminEmail} onChange={e => setForm({...form, adminEmail: e.target.value})} />
              </div>
              <div className="mb-6">
                <label className="form-label">Contraseña Inicial (Default) *</label>
                <input required minLength={6} type="text" className="form-input font-mono" value={form.password} onChange={e => setForm({...form, password: e.target.value})} />
                <span className="text-[11px] text-steel-2 block mt-1">Podés dejar la default o cambiarla (mín. 6 caracteres).</span>
              </div>
              <button type="submit" disabled={saving} className="btn btn-ink w-full py-3 font-bold uppercase tracking-widest text-[13px] cursor-pointer">
                {saving ? 'Procesando...' : 'Habilitar Inquilino'}
              </button>
            </form>
          </div>
        </div>

        {/* COLUMNA 2: LISTADO DE EMPRESAS */}
        <div className="xl:col-span-2">
          <div className="bg-white border border-steel rounded shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-steel bg-paper/30 flex justify-between items-center">
              <h3 className="text-[14px] font-oswald font-bold uppercase tracking-wide text-ink m-0">Rendimiento por Franquicia</h3>
              <span className="text-[11px] text-steel-2">Hacé clic en una empresa para ver detalles</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[13px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-steel text-[#5B615E] bg-white">
                    <th className="font-semibold text-[10.5px] uppercase tracking-wider px-5 py-3">Razón Social</th>
                    <th className="font-semibold text-[10.5px] uppercase tracking-wider px-5 py-3 text-center">Locales</th>
                    <th className="font-semibold text-[10.5px] uppercase tracking-wider px-5 py-3 text-center">Equipos</th>
                    <th className="font-semibold text-[10.5px] uppercase tracking-wider px-5 py-3">Tenant ID</th>
                    <th className="px-5 py-3 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {empresas.map((emp) => (
                    <tr
                      key={emp.id}
                      onClick={() => setSelectedEmpresa(emp)}
                      className="border-b border-steel last:border-0 hover:bg-paper transition-colors cursor-pointer group"
                    >
                      <td className="px-5 py-4">
                        <div className="font-bold text-ink group-hover:text-[#4285F4] transition-colors">{emp.nombre}</div>
                        <div className="text-steel-2 text-[11px] mt-0.5">{emp.adminId}</div>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="font-bold text-[14px]">{emp.cantidadLocales}</span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="font-bold text-[14px] text-red">{emp.cantidadMatafuegos}</span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-[10px] text-steel-2 font-mono bg-paper/80 rounded px-2 py-1 inline-block border border-steel/50">
                          {emp.id}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={(e) => handleOpenEdit(e, emp)}
                          className="opacity-0 group-hover:opacity-100 text-[10px] uppercase font-bold text-steel-2 hover:text-ink transition-all px-2.5 py-1 bg-white border border-steel rounded cursor-pointer"
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {empresas.length === 0 && (
                    <tr>
                      <td colSpan="5" className="px-5 py-12 text-center text-steel-2 italic">
                        Todavía no hay empresas dadas de alta en la plataforma.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: DETALLES DE LA EMPRESA SELECCIONADA */}
      {selectedEmpresa && (
        <div className="fixed inset-0 bg-ink/70 z-50 flex items-center justify-center p-5 backdrop-blur-sm">
          <div className="bg-white rounded max-w-[700px] w-full shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-steel flex justify-between items-start bg-paper/30">
              <div>
                <h3 className="text-[22px] font-oswald uppercase tracking-wide text-ink m-0">{selectedEmpresa.nombre}</h3>
                <div className="flex gap-4 mt-2 flex-wrap">
                  <span className="text-[12px] text-steel-2 font-mono">CUIT: {selectedEmpresa.cuit}</span>
                  <span className="text-[12px] text-steel-2 font-mono">Admin: {selectedEmpresa.adminId}</span>
                  <span className="text-[12px] text-steel-2 font-mono">Alta: {selectedEmpresa.fechaAlta || '-'}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedEmpresa(null)}
                className="text-steel-2 hover:text-red font-bold text-xl leading-none cursor-pointer border-none bg-transparent"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
                <div className="border border-steel rounded p-3 text-center">
                  <div className="text-[10px] uppercase text-steel-2 font-bold mb-1">Locales</div>
                  <div className="text-xl font-oswald font-bold">{selectedEmpresa.cantidadLocales}</div>
                </div>
                <div className="border border-steel rounded p-3 text-center">
                  <div className="text-[10px] uppercase text-steel-2 font-bold mb-1">Equipos</div>
                  <div className="text-xl font-oswald font-bold text-ink">{selectedEmpresa.cantidadMatafuegos}</div>
                </div>
                <div className="border border-green/30 bg-green/5 rounded p-3 text-center">
                  <div className="text-[10px] uppercase text-[#2e7d32] font-bold mb-1">Vigentes</div>
                  <div className="text-xl font-oswald font-bold text-[#2e7d32]">{vigentesEmpresa}</div>
                </div>
                <div className="border border-red/30 bg-red/5 rounded p-3 text-center">
                  <div className="text-[10px] uppercase text-red font-bold mb-1">Vencidos</div>
                  <div className="text-xl font-oswald font-bold text-red">{vencidosEmpresa}</div>
                </div>
              </div>

              <h4 className="text-[13px] font-bold uppercase tracking-wider text-ink mb-4 border-b border-steel pb-2">Cartera de Clientes ({localesSeleccionados.length})</h4>

              <div className="space-y-3">
                {localesSeleccionados.map(loc => {
                  const cantEquipos = loc.equipos ? loc.equipos.length : 0;
                  return (
                    <div key={loc.id} className="flex justify-between items-center p-3 border border-steel rounded hover:bg-paper transition-colors">
                      <div>
                        <div className="font-bold text-[13.5px] text-ink">{loc.name}</div>
                        <div className="text-[11.5px] text-steel-2 mt-0.5">{loc.addr}</div>
                      </div>
                      <div className="text-right">
                        <span className="bg-ink text-white text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wide">
                          {cantEquipos} Equipos
                        </span>
                      </div>
                    </div>
                  );
                })}
                {localesSeleccionados.length === 0 && (
                  <div className="text-center text-steel-2 text-[13px] italic py-4">
                    Esta empresa aún no ha cargado locales en el sistema.
                  </div>
                )}
              </div>
            </div>

            {/* ACCIONES DE LA EMPRESA */}
            <div className="p-4 border-t border-steel bg-paper/30 flex justify-between gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleEliminarEmpresa(selectedEmpresa)}
                className="btn border border-red text-red hover:bg-red/10 px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer w-auto"
              >
                {saving ? 'Eliminando...' : 'Eliminar Empresa'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={(e) => handleOpenEdit(e, selectedEmpresa)}
                className="btn btn-ink px-5 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer w-auto"
              >
                Modificar Datos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MODIFICAR / ELIMINAR EMPRESA */}
      {editingEmpresa && (
        <div className="fixed inset-0 bg-ink/70 z-50 flex items-center justify-center p-5 backdrop-blur-sm">
          <div className="bg-white rounded max-w-[450px] w-full p-6 shadow-2xl">
            <h3 className="text-[16px] font-oswald uppercase tracking-wide mb-4 text-ink">Modificar Empresa</h3>

            <form onSubmit={handleUpdateEmpresa}>
              <div className="mb-4">
                <label className="form-label">Nombre de la Empresa *</label>
                <input
                  required
                  type="text"
                  className="form-input"
                  value={editingEmpresa.nombre}
                  onChange={e => setEditingEmpresa({...editingEmpresa, nombre: e.target.value})}
                />
              </div>

              <div className="mb-4">
                <label className="form-label">CUIT / RUT *</label>
                <input
                  required
                  type="text"
                  className="form-input font-mono"
                  value={editingEmpresa.cuit}
                  onChange={e => setEditingEmpresa({...editingEmpresa, cuit: e.target.value})}
                />
              </div>

              <div className="mb-6">
                <label className="form-label">Correo del Administrador *</label>
                <input
                  required
                  type="email"
                  className="form-input font-mono"
                  value={editingEmpresa.adminId}
                  onChange={e => setEditingEmpresa({...editingEmpresa, adminId: e.target.value})}
                />
                <span className="text-[11px] text-steel-2 block mt-1">
                  Actualiza el correo habilitado en Firestore. Si usás un correo sin Gmail nuevo, crealo en Firebase Auth o usá una cuenta de Google.
                </span>
              </div>

              <div className="flex gap-2 flex-col sm:flex-row">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleEliminarEmpresa(editingEmpresa)}
                  className="btn border border-red text-red hover:bg-red/10 flex-1 mb-2 sm:mb-0 cursor-pointer"
                >
                  Eliminar
                </button>
                <div className="flex gap-2 flex-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setEditingEmpresa(null)}
                    className="btn btn-outline flex-1 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn btn-ink flex-1 cursor-pointer"
                  >
                    {saving ? 'Guardando...' : 'Guardar'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}