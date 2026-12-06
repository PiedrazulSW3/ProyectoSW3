import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";
import { ROLES } from "./config/roles";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicOnlyRoute from "./components/PublicOnlyRoute";
import HomeView from "./views/HomeView";
import AuthLayout from "./layout/AuthLayout";
import LoginView from "./views/LoginView";
import RegisterView from "./views/RegisterView";
import ScheduleAppointmentView from "./views/ScheduleAppointmentView";
import MyAppointmentsView from "./views/MyAppointmentsView";
import UserLayout from "./layout/UserLayout";
import SchedulerView from "./views/SchedulerView";
import AdminLayout from "./layout/AdminLayout";
import AdminConfigView from "./views/AdminConfigView";
import AdminRegisterProfessionalView from "./views/AdminRegisterProfessionalView";

const AnnualReportView = lazy(() => import("./views/AnnualReportView"));

export default function Router() {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<PublicOnlyRoute />}>
                    <Route element={<AuthLayout />}>
                        <Route path='/auth/login' element={<LoginView />} />
                        <Route path='/auth/register' element={<RegisterView />} />
                    </Route>
                </Route>

                <Route element={<ProtectedRoute allowedRoles={[ROLES.PATIENT]} />}>
                    <Route element={<UserLayout />}>
                        <Route path='/my-appointments' element={<MyAppointmentsView />} />
                        <Route path='/schedule-appointment' element={<ScheduleAppointmentView />} />
                    </Route>
                </Route>

                <Route element={<ProtectedRoute allowedRoles={[ROLES.SCHEDULER, ROLES.PROFESSIONAL]} />}>
                    <Route element={<UserLayout />}>
                        <Route path='/scheduler' element={<SchedulerView />} />
                    </Route>
                </Route>

                <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
                    <Route element={<AdminLayout />}>
                        <Route path='/admin/config' element={<AdminConfigView />} />
                        <Route path='/admin/register-professional' element={<AdminRegisterProfessionalView />} />
                        <Route path='/reports' element={
                            <Suspense fallback={<p role="status">Cargando reporte…</p>}>
                                <AnnualReportView scope="admin" />
                            </Suspense>
                        } />
                    </Route>
                </Route>

                <Route element={<ProtectedRoute allowedRoles={[ROLES.PROFESSIONAL]} />}>
                    <Route element={<UserLayout />}>
                        <Route path='/my-reports' element={
                            <main className="mx-auto max-w-7xl px-6 py-8 lg:px-8">
                                <Suspense fallback={<p role="status">Cargando reporte…</p>}>
                                    <AnnualReportView scope="personal" />
                                </Suspense>
                            </main>
                        } />
                    </Route>
                </Route>

                <Route path='/' element={<HomeView />} />
                <Route path='*' element={<Navigate to='/' replace />} />
            </Routes>
        </BrowserRouter>
    )
}
