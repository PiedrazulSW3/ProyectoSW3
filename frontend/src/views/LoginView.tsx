import { Link } from "react-router-dom"
import ErrorMessage from "../components/ErrorMessage"
import { useLoginViewModel } from "../viewmodels/useLoginViewModel"

export default function LoginView() {
    const { register, handleSubmit, errors, handleLogin } = useLoginViewModel()

    return (
        <>
            <form
                onSubmit={handleSubmit(handleLogin)}
                className="max-w-lg mx-auto bg-white px-5 py-6 sm:p-10 rounded-2xl space-y-6 sm:space-y-10 sm:mt-10 shadow-xl"
                noValidate
            >

                <div>
                    <h1 className="text-2xl text-center text-black font-bold pb-2">Bienvenido de nuevo</h1>
                    <p className="text-lg text-center text-slate-500 mt-0">Ingresa a tu portal de salud piedrazul</p>
                </div>
                <div className="grid grid-cols-1 space-y-3">
                    <label htmlFor="cedUser" className="text-lg font-medium text-slate-800">Número de cedula</label>
                    <input
                        id="cedUser"
                        type="text"
                        inputMode="numeric"
                        placeholder="Ej: 12345678"
                        className="border-solid border p-3 rounded-xl placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 transition-colors"
                        onInput={(e) => {
                            const target = e.target as HTMLInputElement;
                            target.value = target.value.replace(/\D/g, '');
                        }}
                        {...register("cedUser", {
                            required: "El número de cedula es obligatorio",
                        })}
                    />
                    {errors.cedUser && (
                        <ErrorMessage>{errors.cedUser.message}</ErrorMessage>
                    )}

                </div>
                <div className="grid grid-cols-1 space-y-3">
                    <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1">
                        <label htmlFor="password" className="text-lg font-medium text-slate-800 ">Contraseña</label>
                        <Link to="/" className="text-sm text-custom-blue hover:underline">
                            ¿Olvidaste tu contraseña?
                        </Link>
                    </div>
                    <input
                        id="password"
                        type="password"
                        placeholder="&#x25cf;&#x25cf;&#x25cf;&#x25cf;&#x25cf;&#x25cf;&#x25cf;"
                        className="border-solid border p-3 rounded-xl placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 transition-colors"
                        {...register("password", {
                            required: "La contraseña es obligatoria",
                        })}
                    />
                    {errors.password && (
                        <ErrorMessage>{errors.password.message}</ErrorMessage>
                    )}

                </div>

                <input
                    type="submit"
                    className="bg-custom-blue p-3 text-lg w-full text-white rounded-lg font-semibold cursor-pointer"
                    value='Iniciar Sesión'
                />

                <nav className="mt-10 pb-2">
                    <Link
                        className="text-center text-slate-500 text-lg block"
                        to="/auth/register"
                    >¿Aún no tienes cuenta? <span className="text-custom-blue font-semibold">Regístrate aquí</span></Link>
                </nav>
            </form>
        </>
    )
}