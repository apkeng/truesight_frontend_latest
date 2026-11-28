import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import Title from "../../../components/Title";
import Button from "../../../components/Button";
import { IoMdAdd } from "react-icons/io";
import { getInitials } from "../../../utils";
import clsx from "clsx";
import ConfirmatioDialog, { UserAction } from "../../../components/Dialogs";
import AddUser from "../../../components/AddUser";
import ResetPasswordDialog from "../../../components/ResetPasswordDialog";
import Loading from "../../../components/Loading";
import { deleteInstituteUser, getInstituteMembers } from "../../../utils/apiServices";

const Team = () => {
  const [openDialog, setOpenDialog] = useState(false);
  const [open, setOpen] = useState(false);
  const [openAction, setOpenAction] = useState(false);
  const [selected, setSelected] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [resetPasswordUser, setResetPasswordUser] = useState(null);
  const [openResetPassword, setOpenResetPassword] = useState(false);

  // Loaded through the backend: the browser isn't signed in to Firebase, and
  // the old two-step Firestore lookup showed an empty table until it finished.
  const loadUsers = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const members = await getInstituteMembers();
      setUsers(members.filter((user) => user.role !== "Institute Admin"));
    } catch (error) {
      console.error("Failed to load team:", error);
      setLoadError(error.message || "Couldn't load your team.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Re-read the list after an add/edit so it shows what was actually saved.
  const handleUserAddedOrUpdated = () => {
    loadUsers();
  };

  const userActionHandler = () => {};

  const deleteHandler = async () => {
    if (selected) {
      try {
        await deleteInstituteUser(selected);
        setUsers((current) => current.filter((user) => user._id !== selected));
        toast.success("User removed.");
      } catch (error) {
        console.error("Failed to delete user:", error);
        toast.error(error.message || "Failed to remove user.");
      } finally {
        setOpenDialog(false);
        setSelected(null);
      }
    }
  };

  const deleteClick = (id) => {
    setSelected(id);
    setOpenDialog(true);
  };

  const editClick = (user) => {
    setSelected(user);
    setOpen(true);
  };

  const resetPasswordClick = (user) => {
    setResetPasswordUser(user);
    setOpenResetPassword(true);
  };

  // Helper function to map role codes to display names
  const mapRoleToDisplayName = (roleCode) => {
    const roleMapping = {
      "Level-1": "Teacher",
      "Level-2": "Student",
    };
    return roleMapping[roleCode] || roleCode;
  };

  const TableHeader = () => (
    <thead className="border-b border-gray-300">
      <tr className="text-black text-left">
        <th className="py-2" style={{ width: "200px" }}>
          Full Name
        </th>
        <th className="py-2" style={{ width: "300px" }}>
          Email
        </th>
        <th className="py-2" style={{ width: "150px" }}>
          Role
        </th>
        <th className="py-2" style={{ width: "100px" }}>
          Active
        </th>
        <th className="py-2" style={{ width: "150px", textAlign: "center" }}>
          Actions
        </th>
      </tr>
    </thead>
  );

  const TableRow = ({ user }) => (
    <tr className="border-b border-gray-200 text-gray-600 hover:bg-gray-400/10">
      <td className="p-2">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full text-white flex items-center justify-center text-sm bg-blue-700">
            {getInitials(user.name)}
          </div>
          {user.name}
        </div>
      </td>
      <td className="p-2">{user.email || "N/A"}</td>
      <td className="p-2">
        <div className="flex gap-2 items-center">
          <span
            className={`px-3 py-1 rounded-l-full ${
              user.role === "Level-2"
                ? "bg-blue-100 text-blue-700"
                : "bg-green-100 text-green-700"
            }`}
          >
            {mapRoleToDisplayName(user.role)}
          </span>
          {user.role === "Level-2" && (
            <span className="text-xs text-gray-700 px-3 py-1">
              {(user.educationLevel || "N/A").split(" ").join("-")}
            </span>
          )}
        </div>
      </td>
      <td className="p-2">
        <button
          className={clsx(
            "w-fit px-4 py-1 rounded-full",
            user.isActive ? "bg-blue-200" : "bg-yellow-100"
          )}
        >
          {user.isActive ? "Active" : "Disabled"}
        </button>
      </td>
      <td className="p-2 flex gap-4 justify-end sticky-column">
        <Button
          className="text-blue-600 hover:text-blue-500 font-semibold"
          label="Edit"
          type="button"
          onClick={() => editClick(user)}
        />
        <Button
          className="text-slate-600 hover:text-slate-500 font-semibold"
          label="Reset Password"
          type="button"
          onClick={() => resetPasswordClick(user)}
        />
        <Button
          className="text-red-700 hover:text-red-500 font-semibold"
          label="Delete"
          type="button"
          onClick={() => deleteClick(user._id)}
        />
      </td>
    </tr>
  );

  return (
    <>
      <div className="w-full mt-3 md:px-1 px-0 mb-6">
        <div className="flex items-center justify-between mb-8">
          <Title title="Team Members" />
          <Button
            label="Add New User"
            icon={<IoMdAdd className="text-lg" />}
            className="flex flex-row-reverse gap-1 items-center bg-blue-600 text-white rounded-md 2xl:py-2.5"
            onClick={() => {
              setSelected(null); // Reset selected state
              setOpen(true); // Open the form
            }}
          />
        </div>
        <div className="bg-white px-2 md:px-4 py-4 shadow-md rounded">
          <div className="overflow-x-auto">
            <table className="w-full mb-5">
              <TableHeader />
              <tbody>
                {!loading && !loadError && users.map((user, index) => (
                  <TableRow key={user._id || index} user={user} />
                ))}
              </tbody>
            </table>
            {loading && <Loading message="Loading team..." />}
            {!loading && loadError && (
              <div className="py-8 text-center text-sm text-gray-600">
                <p className="mb-3">{loadError}</p>
                <Button
                  label="Try again"
                  type="button"
                  className="bg-blue-600 text-white rounded-md px-4 py-2"
                  onClick={loadUsers}
                />
              </div>
            )}
            {!loading && !loadError && users.length === 0 && (
              <p className="py-8 text-center text-sm text-gray-500">
                No teachers or students yet. Use &ldquo;Add New User&rdquo; to add one.
              </p>
            )}
          </div>
        </div>
      </div>

      <AddUser
        open={open}
        setOpen={setOpen}
        userData={selected}
        key={new Date().getTime().toString()}
        onUserAddedOrUpdated={handleUserAddedOrUpdated} // Pass the callback here
      />

      <ConfirmatioDialog
        open={openDialog}
        setOpen={setOpenDialog}
        onClick={deleteHandler}
      />

      <ResetPasswordDialog
        open={openResetPassword}
        setOpen={setOpenResetPassword}
        user={resetPasswordUser}
      />

      <UserAction
        open={openAction}
        setOpen={setOpenAction}
        onClick={userActionHandler}
      />
    </>
  );
};

export default Team;
