
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import Logo from "./Logo";
import HomeNavigation from "./HomeNavigation";
import UserNavigation from "./UserNavigation";

interface HeaderProps {
    navigation?: ReactNode;
    className?: string;
    logoSrc?: string;
}

export default function Header({ navigation, className, logoSrc }: HeaderProps) {

    const location = useLocation()

    const defaultNavigation = () => {
        if (location.pathname === '/') return <HomeNavigation />;
        return <UserNavigation />;
    }

    return (
        <header className={className ?? "bg-white py-4 shadow-sm lg:sticky top-0 z-50"}>
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-center justify-between gap-3">
                <div className="flex-shrink-0">
                    {logoSrc ? (
                        <Link to={'/'}>
                            <img src={logoSrc} className="w-40 block" alt="logo piedrazul" />
                        </Link>
                    ) : (
                        <Logo />
                    )}
                </div>
                <nav className={logoSrc ? "w-full min-w-0 lg:ml-6 lg:flex-1" : "w-full min-w-0 lg:w-auto"}>
                    {navigation ?? defaultNavigation()}
                </nav>
            </div>
        </header>
    )
}
