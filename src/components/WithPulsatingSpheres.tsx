import { Outlet } from "react-router-dom";

const PulsatingSpheres = () => {
  return (
    <>
      <div
        className="fixed left-0 top-0 z-[1] h-[33vw] w-[33vw] origin-top-left animate-pulse-custom
          bg-[radial-gradient(circle_at_0%_0%,theme(colors.custom-pink)_30%,transparent_70%)]"
      />
      <div
        className="fixed bottom-0 right-0 z-[1] h-[33vw] w-[33vw] origin-bottom-right animate-pulse-custom
          bg-[radial-gradient(circle_at_100%_100%,theme(colors.custom-pink)_30%,transparent_70%)]
          [animation-delay:-2.5s]"
      />
    </>
  );
};

export const WithPulsatingSpheres = () => {
  return (
    <>
      <PulsatingSpheres />
      <Outlet />
    </>
  );
};
