import { NavLink } from "react-router-dom";
import LogoutButton from "./LogoutButton";
import { useUser } from "../hooks/useUser";

const navigationClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? "bg-indigo-700 text-white" : "text-indigo-100 hover:bg-indigo-900 hover:text-white"}`;

export default function AdminNavigation() {
    const { user } = useUser();
    const name = user?.nameUser || "Administrador";
    const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("");

    return (
        <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 sm:gap-3">
                <NavLink to="/admin/config" className={navigationClass}>Configuración</NavLink>
                <NavLink to="/admin/register-professional" className={navigationClass}>Registrar profesional</NavLink>
                <NavLink to="/reports" className={navigationClass}>Reportes</NavLink>
            </div>
            <details className="relative shrink-0">
                <summary aria-label={`Cuenta de ${name}`} className="grid size-10 cursor-pointer list-none place-items-center rounded-full border-2 border-indigo-400 bg-indigo-800 text-sm font-bold uppercase text-white [&::-webkit-details-marker]:hidden">
                    {initials}
                </summary>
                <div className="absolute right-0 z-10 mt-2 min-w-40 rounded-lg border border-indigo-100 bg-white p-2 text-gray-800 shadow-md">
                    <p className="px-3 py-1 text-sm font-semibold">{name}</p>
                    <LogoutButton className="w-full rounded px-3 py-2 text-left text-sm hover:bg-indigo-50" />
                </div>
            </details>
        </div>
    );
}
