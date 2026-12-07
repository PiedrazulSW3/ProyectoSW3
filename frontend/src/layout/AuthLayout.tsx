import { Outlet } from "react-router-dom"
import { Toaster } from "sonner"

export default function AuthLayout() {
    return (
        <>
            <div className="bg-custom-light min-h-screen">
                <div className="max-w-5xl mx-auto px-4 sm:px-5 sm:pt-10">
                    <div className="py-5 sm:py-10">
                        <Outlet />
                    </div>
                </div>
            </div>
            <Toaster position='top-right' />
        </>
    )
}