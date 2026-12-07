import { Link } from "react-router-dom";
import LogoutButton from "./LogoutButton";
import { ROLE_HOME } from "../config/roles";
import { getToken, getRoleFromToken } from "../utils/session";

export default function HomeNavigation() {
    const token = getToken();
    const role = getRoleFromToken();
    const isLoggedIn = !!token && !!role;

    return (
        <>
            <div className="grid grid-cols-2 items-center gap-2 text-center sm:flex sm:flex-wrap sm:justify-center sm:gap-4 lg:gap-6">

                <a
                    href="#sobre-nosotros"
                    className="text-slate-600 hover:text-custom-blue text-base lg:text-lg transition-colors"
                >
                    Sobre Nosotros
                </a>
                <a
                    href="#especialidades"
                    className="text-slate-600 hover:text-custom-blue text-base lg:text-lg transition-colors"
                >
                    Especialidades
                </a>

                {isLoggedIn ? (
                    <>
                        <LogoutButton className="text-slate-600 hover:text-custom-blue text-base lg:text-lg cursor-pointer transition-colors" />
                        <Link
                            className=" bg-custom-blue text-white py-2 px-6 font-semibold text-base lg:text-lg cursor-pointer rounded-md"
                            to={ROLE_HOME[role]}
                        >Ir a mi panel</Link>
                    </>
                ) : (
                    <>
                        <Link
                            className="text-slate-600 hover:text-custom-blue text-base lg:text-lg cursor-pointer"
                            to='/auth/login'
                        >Iniciar sesión</Link>

                        <Link
                            className=" bg-custom-blue text-white py-2 px-6 font-semibold text-base lg:text-lg cursor-pointer rounded-md"
                            to='/auth/register'
                        >Registrarse</Link>
                    </>
                )}
            </div>
        </>
    )
}